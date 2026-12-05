"""Deploy a clean candidate checkout into a private, immutable release.

Run as the existing Linux operator. Does not change sudo, Docker, main,
shared-dev or the v47 service. Toolchains and private environment must exist.
"""

import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import time
import urllib.request


def run(args, **kwargs):
    return subprocess.run(args, check=True, text=True, capture_output=True, **kwargs)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkout", type=Path, required=True)
    parser.add_argument("--private-root", type=Path, required=True)
    args = parser.parse_args()
    os.umask(0o077)
    checkout = args.checkout.resolve(strict=True)
    private = args.private_root.resolve(strict=True)
    if private == checkout or private.is_relative_to(checkout):
        raise SystemExit("Private data must stay outside the checkout")
    branch = run(["git", "branch", "--show-current"], cwd=checkout).stdout.strip()
    if not branch.startswith("feature/"):
        raise SystemExit("Only a feature candidate branch can be deployed by this tool")
    if run(["git", "status", "--porcelain"], cwd=checkout).stdout.strip():
        raise SystemExit("Commit and review the candidate before deployment")
    commit = run(["git", "rev-parse", "HEAD"], cwd=checkout).stdout.strip()
    release = private / "releases" / commit
    if release.exists():
        raise SystemExit("Release already exists; inspect its manifest before reuse")
    release.mkdir(parents=True, mode=0o700)
    selections = [
        "apps/api/src",
        "apps/api/migrations",
        "apps/api/alembic.ini",
        "apps/api/pyproject.toml",
        "apps/api/uv.lock",
        "apps/web/dist",
        "tools/v48_resource_lab",
        "docs/planning/v48/resource-policy-candidate.json",
    ]
    for name in selections:
        source = checkout / name
        destination = release / name
        destination.parent.mkdir(parents=True, exist_ok=True)
        if source.is_dir():
            shutil.copytree(
                source,
                destination,
                ignore=shutil.ignore_patterns("__pycache__", "*.pyc"),
            )
        else:
            shutil.copy2(source, destination)
    manifest = {
        str(p.relative_to(release)): hashlib.sha256(p.read_bytes()).hexdigest()
        for p in release.rglob("*")
        if p.is_file()
    }
    (release / "release.json").write_text(
        json.dumps({"commit": commit, "branch": branch, "files": manifest}, indent=2)
    )
    envfile = private / "runtime.env"
    previous = envfile.read_text()
    settings = dict(line.split("=", 1) for line in previous.splitlines() if "=" in line)
    settings.update(
        {
            "PYTHONPATH": str(release / "apps/api/src"),
            "DOCFLOW_V48_WEB_DIST": str(release / "apps/web/dist"),
            "DOCFLOW_V48_RESOURCE_RUNNER": str(
                release / "tools/v48_resource_lab/run.py"
            ),
            "DOCFLOW_V48_COMMIT": commit,
        }
    )
    (private / "previous-runtime.env").write_text(previous)
    temporary = private / "runtime.env.new"
    temporary.write_text("".join(f"{k}={v}\n" for k, v in settings.items()))
    temporary.replace(envfile)
    units = Path.home() / ".config/systemd/user"
    for name in ("api", "worker"):
        unit = units / f"docflow-v48-{name}.service"
        content = unit.read_text()
        content = (
            "\n".join(
                "WorkingDirectory=" + str(release / "apps/api")
                if line.startswith("WorkingDirectory=")
                else line
                for line in content.splitlines()
            )
            + "\n"
        )
        unit.write_text(content)
    run(["systemctl", "--user", "daemon-reload"])
    run(["systemctl", "--user", "restart", "docflow-v48-api", "docflow-v48-worker"])
    for _ in range(20):
        try:
            with urllib.request.urlopen(
                "http://127.0.0.1:5182/health", timeout=3
            ) as response:
                result = json.load(response)
            if result.get("version") == commit:
                (private / "deployment.json").write_text(
                    json.dumps(
                        {"commit": commit, "release": str(release), "health": result},
                        indent=2,
                    )
                )
                print(
                    json.dumps(
                        {
                            "commit": commit,
                            "url": "http://127.0.0.1:5182/",
                            "health": "ok",
                        }
                    )
                )
                return
        except (OSError, ValueError):
            pass
        time.sleep(1)
    raise SystemExit(
        "Candidate health failed. Previous environment retained for rollback."
    )


if __name__ == "__main__":
    main()
