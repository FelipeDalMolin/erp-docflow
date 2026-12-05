"""Durable leased queue; every heavy capability runs inside the measured cgroup."""

import json
import os
import signal
import subprocess
import sys
import time
from pathlib import Path

from . import storage
from .db import execute, jdump, one, transaction, uid

STOP = False


def stopped(*args):
    global STOP
    STOP = True


def claim():
    with transaction() as c:
        execute(
            c,
            (
                "UPDATE v48_jobs SET state=CASE WHEN cancel_requested THEN "
                "'cancelled' WHEN attempts>=2 THEN 'failed' ELSE 'queued' "
                "END,\n            error_code='LEASE_EXPIRED',worker_token=N"
                "ULL,lease_until=NULL\n            WHERE state='running' "
                "AND lease_until<now()"
            ),
        )
        job = one(
            c,
            (
                "SELECT j.*,d.file_id FROM v48_jobs j JOIN v48_documents d "
                "ON d.id=j.document_id\n            WHERE j.state='queued' "
                "AND NOT j.cancel_requested ORDER BY j.created_at FOR "
                "UPDATE OF j SKIP LOCKED LIMIT 1"
            ),
        )
        if not job:
            return None
        token = uid()
        execute(
            c,
            (
                "UPDATE v48_jobs SET state='running',worker_token=:token,le"
                "ase_until=now()+interval '90 seconds',\n            "
                "attempts=attempts+1,started_at=now(),finished_at=NULL,erro"
                "r_code=NULL WHERE id=:id"
            ),
            token=token,
            id=job["id"],
        )
        job["worker_token"] = token
        job["attempts"] += 1
        job["file"] = one(
            c, "SELECT * FROM file_objects WHERE id=:id", id=job["file_id"]
        )
        return job


def complete(job, state, result, metrics, error=None):
    with transaction() as c:
        held = one(
            c,
            (
                "SELECT id FROM v48_jobs WHERE id=:id AND "
                "worker_token=:token AND state='running' FOR UPDATE"
            ),
            id=job["id"],
            token=job["worker_token"],
        )
        if not held:
            return
        execute(
            c,
            (
                "INSERT INTO v48_attempts(id,job_id,sequence,worker_token,s"
                "tatus,result,metrics,error_code)\n            "
                "VALUES(:id,:job,:sequence,:token,:status,CAST(:result AS "
                "jsonb),CAST(:metrics AS jsonb),:error)\n            ON "
                "CONFLICT(job_id,sequence) DO NOTHING"
            ),
            id=uid(),
            job=job["id"],
            sequence=job["attempts"],
            token=job["worker_token"],
            status=state,
            result=jdump(result),
            metrics=jdump(metrics),
            error=error,
        )
        execute(
            c,
            (
                "UPDATE v48_jobs SET state=:state,result=CAST(:result AS "
                "jsonb),metrics=CAST(:metrics AS jsonb),\n            "
                "error_code=:error,finished_at=now(),lease_until=NULL,worke"
                "r_token=NULL WHERE id=:id AND worker_token=:token"
            ),
            state=state,
            result=jdump(result),
            metrics=jdump(metrics),
            error=error,
            id=job["id"],
            token=job["worker_token"],
        )


def process(job):
    root = Path(os.environ["DOCFLOW_V48_ROOT"])
    folder = root / "processing" / str(job["id"]) / str(job["attempts"])
    folder.mkdir(mode=0o700, parents=True, exist_ok=False)
    file = job["file"]
    source = folder / "source.bin"
    source.write_bytes(
        storage.read_verified(file["storage_key"], file["sha256"], file["byte_size"])
    )
    config = json.loads((root / "processing-config.json").read_text())
    payload = {
        "input": str(source),
        "output": str(folder / "result.json"),
        "sha256": file["sha256"],
        "mime": file["intake_detected_mime"],
        "provider": job["provider"],
        "page": job["page"],
        "config": config,
    }
    (folder / "input.json").write_text(jdump(payload))
    resource_root = root / "resource-runs"
    resource_root.mkdir(mode=0o700, exist_ok=True)
    runner = os.environ["DOCFLOW_V48_RESOURCE_RUNNER"]
    command = [
        sys.executable,
        runner,
        "--class",
        "local_vlm_small" if job["provider"].startswith("vlm") else "native_ocr",
        "--output-root",
        str(resource_root),
        "--",
        sys.executable,
        str(Path(__file__).with_name("processing_task.py")),
        str(folder / "input.json"),
    ]
    cancelled = False
    with (folder / "controller.log").open("wb") as stdout:
        process = subprocess.Popen(
            command, stdout=stdout, stderr=subprocess.STDOUT, start_new_session=True
        )
        while process.poll() is None:
            with transaction() as c:
                current = one(
                    c,
                    (
                        "SELECT cancel_requested FROM v48_jobs WHERE id=:id AND "
                        "worker_token=:token"
                    ),
                    id=job["id"],
                    token=job["worker_token"],
                )
                if not current or current["cancel_requested"] or STOP:
                    cancelled = True
                else:
                    execute(
                        c,
                        (
                            "UPDATE v48_jobs SET lease_until=now()+interval '90 "
                            "seconds' WHERE id=:id AND worker_token=:token"
                        ),
                        id=job["id"],
                        token=job["worker_token"],
                    )
            if cancelled:
                process.send_signal(signal.SIGINT)
                try:
                    process.wait(timeout=30)
                except subprocess.TimeoutExpired:
                    subprocess.run(
                        [
                            "systemctl",
                            "--user",
                            "stop",
                            "docflow-v48-resource-job.service",
                        ],
                        timeout=15,
                        check=False,
                        capture_output=True,
                    )
                    os.killpg(process.pid, signal.SIGTERM)
                    process.wait(timeout=10)
                break
            time.sleep(2)
    metrics = {}
    for line in (folder / "controller.log").read_text(errors="replace").splitlines():
        try:
            value = json.loads(line)
            if "private_result" in value:
                measured = json.loads(Path(value["private_result"]).read_text())
                metrics = {
                    key: measured.get(key)
                    for key in (
                        "status",
                        "memory_peak_bytes",
                        "workload_elapsed_seconds",
                        "elapsed_seconds",
                        "limits_verified_before_workload",
                        "final_measurement_complete",
                        "policy_sha256",
                        "resource_class",
                    )
                }
        except (ValueError, OSError):
            pass
    result = (
        json.loads((folder / "result.json").read_text())
        if (folder / "result.json").exists()
        else {}
    )
    if cancelled:
        state = "queued" if STOP and job["attempts"] < 2 else "cancelled"
        complete(job, state, result, metrics, "WORKER_STOPPED" if STOP else "CANCELLED")
    elif (
        process.returncode != 0
        or metrics.get("status") != "SUCCESS"
        or not metrics.get("final_measurement_complete")
    ):
        complete(
            job,
            "failed",
            result,
            metrics,
            "RESOURCE_" + metrics.get("status", "INCONCLUSIVE"),
        )
    else:
        complete(
            job,
            result.get("status", "failed"),
            result,
            metrics,
            result.get("error_code"),
        )


def main():
    os.umask(0o077)
    signal.signal(signal.SIGTERM, stopped)
    signal.signal(signal.SIGINT, stopped)
    while not STOP:
        # Backpressure: wait before claiming when the common heavy slot is occupied.
        state = subprocess.run(
            [
                "systemctl",
                "--user",
                "show",
                "docflow-v48-resource-job.service",
                "-p",
                "ActiveState",
                "--value",
            ],
            capture_output=True,
            text=True,
            timeout=10,
        ).stdout.strip()
        if state in ("active", "activating", "deactivating"):
            time.sleep(2)
            continue
        job = claim()
        if not job:
            time.sleep(2)
            continue
        try:
            process(job)
        except Exception as e:
            complete(job, "failed", {}, {}, type(e).__name__)


if __name__ == "__main__":
    main()
