"""Verify a quiesced private v48 backup by restoring to new DB and bucket.

Run through the private environment launcher after stopping only v48 API/worker.
Existing databases/buckets are never overwritten or dropped.
"""

import hashlib
import json
import os
from pathlib import Path
import subprocess
from datetime import datetime, UTC
from uuid import uuid4

from sqlalchemy import create_engine, inspect
from sqlalchemy.engine import make_url

from erp_docflow_api.configuration import get_database_url
from erp_docflow_api.v48 import db, storage


def main():
    os.umask(0o077)
    private = Path(os.environ["DOCFLOW_V48_ROOT"]).resolve(strict=True)
    stamp = datetime.now(UTC).strftime("%Y%m%dT%H%M%SZ") + "-" + uuid4().hex[:6]
    backup = private / "backups" / stamp
    backup.mkdir(mode=0o700, parents=True)
    originals = backup / "objects"
    originals.mkdir(mode=0o700)
    url = make_url(get_database_url())
    if url.database != "docflow_v48" or url.host != "127.0.0.1":
        raise SystemExit(
            "Only the isolated v48 database may be backed up by this proof"
        )
    restore_db = "docflow_v48_restore_" + stamp.lower().replace("-", "_")
    restore_bucket = "docflow-v48-restore-" + stamp.lower()
    pg = private / "toolchain/postgres/usr/lib/postgresql/16/bin"
    env = {
        **os.environ,
        "PGPASSWORD": url.password,
        "LD_LIBRARY_PATH": str(private / "toolchain/postgres/usr/lib/x86_64-linux-gnu"),
    }
    connection_args = ["-h", url.host, "-p", str(url.port), "-U", url.username]
    subprocess.run(
        [
            str(pg / "pg_dump"),
            *connection_args,
            "-d",
            url.database,
            "-Fc",
            "--no-owner",
            "-f",
            str(backup / "database.dump"),
        ],
        env=env,
        check=True,
        capture_output=True,
    )
    tables = inspect(db.engine()).get_table_names()
    with db.transaction() as c:
        counts = {t: db.one(c, f'SELECT count(*) AS n FROM "{t}"')["n"] for t in tables}
        files = db.rows(c, "SELECT storage_key,sha256,byte_size FROM file_objects")
    originals_verified = 0
    for file in files:
        storage.read_verified(file["storage_key"], file["sha256"], file["byte_size"])
        originals_verified += 1
    objects = []
    s3 = storage.client()
    for page in s3.get_paginator("list_objects_v2").paginate(Bucket=storage.bucket()):
        for item in page.get("Contents", []):
            response = s3.get_object(Bucket=storage.bucket(), Key=item["Key"])
            body = response["Body"]
            try:
                data = body.read(storage.MAX_BYTES + 1)
            finally:
                body.close()
            if len(data) > storage.MAX_BYTES:
                raise RuntimeError("Unexpected oversized stored object")
            name = str(len(objects)).zfill(6) + ".bin"
            (originals / name).write_bytes(data)
            objects.append(
                {
                    "key": item["Key"],
                    "file": name,
                    "sha256": hashlib.sha256(data).hexdigest(),
                    "size": len(data),
                    "mime": response.get("ContentType", "application/octet-stream"),
                }
            )
    admin = create_engine(
        url.set(database="postgres"), isolation_level="AUTOCOMMIT", hide_parameters=True
    )
    with admin.connect() as c:
        c.exec_driver_sql(f'CREATE DATABASE "{restore_db}"')
    subprocess.run(
        [
            str(pg / "pg_restore"),
            *connection_args,
            "-d",
            restore_db,
            "--no-owner",
            "--no-privileges",
            str(backup / "database.dump"),
        ],
        env=env,
        check=True,
        capture_output=True,
    )
    restored = create_engine(url.set(database=restore_db), hide_parameters=True)
    with restored.connect() as c:
        restored_counts = {
            t: db.one(c, f'SELECT count(*) AS n FROM "{t}"')["n"] for t in tables
        }
    if restored_counts != counts:
        raise RuntimeError("Restored row counts differ")
    s3.create_bucket(Bucket=restore_bucket)
    s3.put_bucket_versioning(
        Bucket=restore_bucket, VersioningConfiguration={"Status": "Enabled"}
    )
    for item in objects:
        data = (originals / item["file"]).read_bytes()
        s3.put_object(
            Bucket=restore_bucket,
            Key=item["key"],
            Body=data,
            ContentType=item["mime"],
            IfNoneMatch="*",
        )
        body = s3.get_object(Bucket=restore_bucket, Key=item["key"])["Body"]
        try:
            restored_bytes = body.read(storage.MAX_BYTES + 1)
        finally:
            body.close()
        if hashlib.sha256(restored_bytes).hexdigest() != item["sha256"]:
            raise RuntimeError("Restored original hash differs")
    result = {
        "backup": str(backup),
        "restored_database": restore_db,
        "restored_bucket": restore_bucket,
        "tables": counts,
        "originals_verified": originals_verified,
        "objects_restored": len(objects),
        "dump_sha256": hashlib.sha256(
            (backup / "database.dump").read_bytes()
        ).hexdigest(),
        "restore_verified": True,
        "objects": objects,
    }
    (backup / "manifest.json").write_text(json.dumps(result, indent=2))
    (private / "latest-backup-proof.json").write_text(
        json.dumps(
            {k: v for k, v in result.items() if k not in ("tables", "objects")},
            indent=2,
        )
    )
    print(
        json.dumps(
            {
                "originals_verified": originals_verified,
                "objects_restored": len(objects),
                "tables_verified": len(counts),
                "restore_verified": True,
            }
        )
    )
    restored.dispose()
    admin.dispose()


if __name__ == "__main__":
    main()
