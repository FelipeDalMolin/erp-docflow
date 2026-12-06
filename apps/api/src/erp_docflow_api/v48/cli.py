"""Local operator commands; access links are secrets and must not enter logs."""

import argparse
import getpass
import hashlib
import json
import secrets
from pathlib import Path, PureWindowsPath

from . import documents, storage
from .db import execute, one, transaction, uid
from .security import issue_login_token


def bootstrap():
    with transaction() as c:
        user = one(c, "SELECT * FROM v48_users WHERE username='operador'")
        if user:
            return user
        tenant, actor, party, company, workspace = [uid() for _ in range(5)]
        execute(
            c,
            "INSERT INTO v48_tenants(id,name) VALUES(:id,'DocFlow privado')",
            id=tenant,
        )
        execute(
            c,
            (
                "INSERT INTO v48_users(id,tenant_id,name,username) "
                "VALUES(:id,:tenant,'Operador','operador')"
            ),
            id=actor,
            tenant=tenant,
        )
        execute(
            c,
            (
                "INSERT INTO v48_parties(id,tenant_id,name,kind) "
                "VALUES(:id,:tenant,'Movimento','organization')"
            ),
            id=party,
            tenant=tenant,
        )
        execute(
            c,
            (
                "INSERT INTO v48_companies(id,tenant_id,party_id,name) "
                "VALUES(:id,:tenant,:party,'Movimento')"
            ),
            id=company,
            tenant=tenant,
            party=party,
        )
        execute(
            c,
            (
                "INSERT INTO v48_memberships(tenant_id,user_id,company_id,r"
                "ole) VALUES(:tenant,:user,:company,'admin')"
            ),
            tenant=tenant,
            user=actor,
            company=company,
        )
        execute(
            c,
            (
                "INSERT INTO v48_workspaces(id,tenant_id,name) "
                "VALUES(:id,:tenant,'Avaliação v48')"
            ),
            id=workspace,
            tenant=tenant,
        )
        execute(
            c,
            (
                "INSERT INTO v48_workspace_companies(tenant_id,workspace_id"
                ",company_id) VALUES(:tenant,:workspace,:company)"
            ),
            tenant=tenant,
            workspace=workspace,
            company=company,
        )
    storage.provision()
    return {"id": actor, "tenant_id": tenant}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("bootstrap")
    access = sub.add_parser("access-url")
    access.add_argument("--port", type=int, default=15182)
    access.add_argument("--user", default="operador")
    password = sub.add_parser("set-password")
    password.add_argument("--user", default="operador")
    password.add_argument(
        "--temporary",
        action="store_true",
        help="Generate an initial password, requiring a personal change",
    )
    ingest = sub.add_parser("ingest")
    ingest.add_argument("profile")
    args = parser.parse_args()
    if args.command == "bootstrap":
        bootstrap()
        storage.provision()
        print(json.dumps({"ready": True}))
    elif args.command == "set-password":
        from .passwords import set_operator_password

        if args.temporary:
            password = secrets.token_urlsafe(24)
        else:
            password = getpass.getpass("Nova senha (15 a 128 caracteres): ")
            if password != getpass.getpass("Confirme a senha: "):
                raise SystemExit("As senhas não coincidem")
        set_operator_password(args.user, password, reset_required=args.temporary)
        if args.temporary:
            print(
                json.dumps(
                    {
                        "username": args.user,
                        "initial_password": password,
                        "change_required": True,
                    }
                )
            )
        else:
            print("Senha definida. Sessões anteriores encerradas.")
    elif args.command == "access-url":
        if not 1024 <= args.port <= 65535:
            raise SystemExit("Invalid port")
        with transaction() as c:
            user = one(
                c,
                "SELECT id FROM v48_users WHERE username=:name AND active",
                name=args.user,
            )
            if not user:
                raise SystemExit("Unknown user")
            token = issue_login_token(c, user["id"])
        print(f"http://127.0.0.1:{args.port}/#access={token}")
    else:
        profile_path = Path(args.profile).resolve(strict=True)
        profile = json.loads(profile_path.read_text())
        if not profile.get("real_data_allowed") or profile.get(
            "external_provider_allowed"
        ):
            raise SystemExit("Invalid private profile")
        with transaction() as c:
            actor = one(c, "SELECT * FROM v48_users WHERE username='operador'")
            company = one(
                c,
                (
                    "SELECT company_id FROM v48_memberships WHERE user_id=:id "
                    "ORDER BY company_id LIMIT 1"
                ),
                id=actor["id"],
            )["company_id"]
        processed = 0
        for entry in profile["corpus"]:
            path = (profile_path.parent / entry["file"]).resolve(strict=True)
            if not path.is_relative_to(profile_path.parent):
                raise SystemExit("Invalid corpus path")
            data = path.read_bytes()
            if hashlib.sha256(data).hexdigest() != entry["sha256"]:
                raise SystemExit("Original hash mismatch")
            filename = PureWindowsPath(entry["source"]).name
            documents.intake(
                actor,
                company,
                "movimento-v1:" + entry["case_id"],
                filename,
                "application/pdf",
                data,
                "import",
                entry["case_id"],
            )
            processed += 1
        print(json.dumps({"ingested": processed, "financial_effects": False}))


if __name__ == "__main__":
    main()
