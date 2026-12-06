"""Single-use SSH-issued access links, expiring sessions and scoped commands."""

import hashlib
import secrets
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, Request

from .db import digest, execute, jdump, one, transaction


def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def current_actor(request: Request):
    token = request.cookies.get("docflow_v48_session", "")
    if not token or len(token) > 256:
        raise HTTPException(401, "Entre com seu usuário e senha.")
    with transaction() as c:
        row = one(
            c,
            (
                "SELECT u.*, s.csrf, coalesce(p.reset_required,false) "
                "AS password_change_required FROM v48_sessions s "
                "JOIN v48_users u ON u.id=s.user_id "
                "LEFT JOIN v48_password_credentials p ON p.user_id=u.id "
                "WHERE s.digest=:digest AND "
                "s.expires_at>now() AND u.active"
            ),
            digest=token_hash(token),
        )
    if not row:
        raise HTTPException(
            401, "Sessão expirada. Entre novamente com usuário e senha."
        )
    if request.method not in ("GET", "HEAD"):
        supplied = request.headers.get("x-csrf-token", "")
        if not secrets.compare_digest(supplied, row["csrf"]):
            raise HTTPException(403, "Token de sessão inválido. Recarregue a página.")
    if row["password_change_required"] and request.url.path not in {
        "/api/v48/me",
        "/api/v48/auth/password/change",
        "/api/v48/auth/logout",
    }:
        raise HTTPException(403, "Defina sua senha pessoal antes de continuar.")
    return row


def scope(c, actor, company_id, *, write=False, admin=False):
    membership = one(
        c,
        """SELECT role FROM v48_memberships
        WHERE tenant_id=:tenant AND user_id=:user AND company_id=:company""",
        tenant=actor["tenant_id"],
        user=actor["id"],
        company=company_id,
    )
    if not membership:
        raise HTTPException(404, "Empresa não disponível neste acesso.")
    if (write and membership["role"] == "viewer") or (
        admin and membership["role"] != "admin"
    ):
        raise HTTPException(403, "Esta operação exige permissão adicional na empresa.")
    return membership["role"]


def issue_login_token(c, user_id):
    token = secrets.token_urlsafe(36)
    execute(
        c,
        (
            "INSERT INTO v48_login_tokens(digest,user_id,expires_at) "
            "VALUES(:digest,:user,:expires)"
        ),
        digest=token_hash(token),
        user=user_id,
        expires=datetime.now(UTC) + timedelta(minutes=5),
    )
    return token


def issue_session(c, user_id):
    session = secrets.token_urlsafe(36)
    execute(
        c,
        """INSERT INTO v48_sessions(digest,user_id,csrf,expires_at)
        VALUES(:digest,:user,:csrf,:expires)""",
        digest=token_hash(session),
        user=user_id,
        csrf=secrets.token_urlsafe(32),
        expires=datetime.now(UTC) + timedelta(hours=12),
    )
    return session


def login(token):
    if not isinstance(token, str) or not 20 <= len(token) <= 128:
        raise HTTPException(401, "Acesso inválido ou expirado.")
    with transaction() as c:
        candidate = one(
            c,
            "SELECT user_id FROM v48_login_tokens WHERE digest=:digest",
            digest=token_hash(token),
        )
        if candidate:
            # Lock user before token, matching password rotation and recovery.
            one(
                c,
                "SELECT id FROM v48_users WHERE id=:user FOR UPDATE",
                user=candidate["user_id"],
            )
        row = one(
            c,
            """SELECT t.* FROM v48_login_tokens t
            JOIN v48_users u ON u.id=t.user_id
            WHERE t.digest=:digest AND t.expires_at>now()
            AND t.used_at IS NULL AND u.active FOR UPDATE OF t""",
            digest=token_hash(token),
        )
        if not row:
            raise HTTPException(
                401, "Link expirado ou utilizado. Entre com usuário e senha."
            )
        execute(
            c,
            "UPDATE v48_login_tokens SET used_at=now() WHERE digest=:digest",
            digest=token_hash(token),
        )
        return issue_session(c, row["user_id"])


def command(c, actor, company, key, name, payload, action):
    """Authorization, transaction-scoped serialization and identical replay."""
    scope(c, actor, company, write=True)
    if not key or not 1 <= len(key) <= 128:
        raise HTTPException(422, "Informe uma chave de idempotência válida.")
    unit = f"{company}:{actor['id']}:{key}"
    execute(c, "SELECT pg_advisory_xact_lock(hashtextextended(:unit,0))", unit=unit)
    fingerprint = digest({"command": name, "payload": payload})
    previous = one(
        c,
        (
            "SELECT * FROM v48_commands WHERE company_id=:company AND "
            "actor_id=:actor AND key=:key"
        ),
        company=company,
        actor=actor["id"],
        key=key,
    )
    if previous:
        if previous["digest"] != fingerprint:
            raise HTTPException(409, "Esta requisição já foi usada com outros dados.")
        return previous["response"]
    response = action()
    execute(
        c,
        """INSERT INTO v48_commands(company_id,actor_id,key,digest,response)
        VALUES(:company,:actor,:key,:digest,CAST(:response AS jsonb))""",
        company=company,
        actor=actor["id"],
        key=key,
        digest=fingerprint,
        response=jdump(response),
    )
    return response


def require_open_period(c, company, day):
    # A company lock serializes closing with all financial commands.
    execute(
        c, "SELECT id FROM v48_companies WHERE id=:company FOR UPDATE", company=company
    )
    if one(
        c,
        """SELECT id FROM v48_closings WHERE company_id=:company AND state='closed'
        AND period=date_trunc('month',CAST(:day AS date))::date""",
        company=company,
        day=day,
    ):
        raise HTTPException(
            409, "Período fechado. Reabra-o com motivo antes de alterar fatos."
        )


def scoped_entity(c, table, company, identifier, *, lock=False):
    # table is supplied exclusively by application code, never from URL/user input.
    row = one(
        c,
        f"SELECT * FROM {table} WHERE company_id=:company AND id=:id"
        + (" FOR UPDATE" if lock else ""),
        company=company,
        id=identifier,
    )
    if not row:
        raise HTTPException(404, "Registro não encontrado nesta empresa.")
    return row
