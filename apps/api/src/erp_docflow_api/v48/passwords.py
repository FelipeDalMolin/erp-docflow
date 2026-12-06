"""Password login for the private ERP; no public registration or password logs."""

import hashlib
import secrets
import threading
from datetime import UTC, datetime, timedelta

from argon2 import PasswordHasher, Type
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import HTTPException

from .db import execute, one, transaction
from .security import issue_session

_HASHER = PasswordHasher(time_cost=3, memory_cost=65536, parallelism=1, type=Type.ID)
_HASH_SLOTS = threading.BoundedSemaphore(2)
_DUMMY_HASH = _HASHER.hash(secrets.token_urlsafe(32))
_WINDOW = timedelta(minutes=15)
_COMMON = {
    "123456789012345",
    "1234567890123456",
    "passwordpassword",
    "password123456789",
    "senha12345678901",
    "qwertyuiopasdfgh",
}


def _username(value):
    return value.strip().casefold()


def _bucket(kind, value):
    return hashlib.sha256((kind + ":" + value).encode()).hexdigest()


def consume_attempt(username, peer):
    """Commit limits before credential verification, including failed requests."""
    now = datetime.now(UTC)
    limits = {
        _bucket("account", _username(username)): 8,
        _bucket("peer", peer): 60,
    }
    blocked = False
    with transaction() as c:
        for bucket, limit in sorted(limits.items()):
            execute(
                c,
                """INSERT INTO v48_auth_attempts(bucket)
                VALUES(:bucket) ON CONFLICT DO NOTHING""",
                bucket=bucket,
            )
            row = one(
                c,
                """SELECT * FROM v48_auth_attempts
                WHERE bucket=:bucket FOR UPDATE""",
                bucket=bucket,
            )
            started = row["window_started_at"]
            attempts = row["attempts"]
            if now - started >= _WINDOW:
                started, attempts = now, 0
            blocked = blocked or attempts >= limit
            execute(
                c,
                """UPDATE v48_auth_attempts
                SET window_started_at=:started, attempts=:attempts
                WHERE bucket=:bucket""",
                bucket=bucket,
                started=started,
                attempts=min(attempts + 1, limit),
            )
    if blocked:
        raise HTTPException(
            429,
            "Muitas tentativas. Aguarde 15 minutos e tente novamente.",
            headers={"Retry-After": "900"},
        )


def validate_password(password):
    if not 15 <= len(password) <= 128:
        raise HTTPException(422, "Use uma senha de 15 a 128 caracteres.")
    if password.casefold() in _COMMON or len(set(password)) == 1:
        raise HTTPException(422, "Escolha uma senha menos previsível.")


def hash_password(password):
    validate_password(password)
    with _HASH_SLOTS:
        return _HASHER.hash(password)


def _verify(encoded, password):
    if len(password) > 128:
        return False
    try:
        with _HASH_SLOTS:
            return _HASHER.verify(encoded, password)
    except (VerificationError, InvalidHashError):
        return False


def _credential(c, user_id):
    return one(
        c,
        """SELECT * FROM v48_password_credentials
        WHERE user_id=:user""",
        user=user_id,
    )


def _replace_password(c, user_id, encoded, reset_required):
    execute(
        c,
        """INSERT INTO v48_password_credentials
        (user_id,password_hash,reset_required)
        VALUES(:user,:encoded,:required)
        ON CONFLICT(user_id) DO UPDATE SET password_hash=EXCLUDED.password_hash,
        reset_required=EXCLUDED.reset_required, changed_at=now()""",
        user=user_id,
        encoded=encoded,
        required=reset_required,
    )
    execute(c, "DELETE FROM v48_sessions WHERE user_id=:user", user=user_id)
    execute(c, "DELETE FROM v48_login_tokens WHERE user_id=:user", user=user_id)


def set_operator_password(username, password, *, reset_required=False):
    """Local operator recovery only; never exposed as an anonymous HTTP route."""
    encoded = hash_password(password)
    with transaction() as c:
        user = one(
            c,
            """SELECT id FROM v48_users
            WHERE lower(username)=:username AND active FOR UPDATE""",
            username=_username(username),
        )
        if not user:
            raise ValueError("Unknown active user")
        _replace_password(c, user["id"], encoded, reset_required)


def password_login(username, password, peer):
    consume_attempt(username, peer)
    normalized = _username(username)
    with transaction() as c:
        user = one(
            c,
            """SELECT u.id,u.active,p.password_hash
            FROM v48_users u LEFT JOIN v48_password_credentials p ON p.user_id=u.id
            WHERE lower(u.username)=:username""",
            username=normalized,
        )
    encoded = user["password_hash"] if user and user["password_hash"] else _DUMMY_HASH
    valid = _verify(encoded, password)
    if not valid or not user or not user["active"] or not user["password_hash"]:
        raise HTTPException(401, "Usuário ou senha inválidos.")
    with transaction() as c:
        locked = one(
            c, "SELECT active FROM v48_users WHERE id=:user FOR UPDATE", user=user["id"]
        )
        current = _credential(c, user["id"])
        if not locked["active"] or not current or current["password_hash"] != encoded:
            raise HTTPException(401, "Usuário ou senha inválidos.")
        if _HASHER.check_needs_rehash(encoded):
            execute(
                c,
                """UPDATE v48_password_credentials
                SET password_hash=:encoded WHERE user_id=:user""",
                user=user["id"],
                encoded=hash_password(password),
            )
        return issue_session(c, user["id"])


def change_password(actor, current_password, new_password, peer):
    consume_attempt(actor["username"], peer)
    validate_password(new_password)
    with transaction() as c:
        credential = _credential(c, actor["id"])
    encoded = credential["password_hash"] if credential else _DUMMY_HASH
    if not _verify(encoded, current_password) or not credential:
        raise HTTPException(401, "Senha atual inválida.")
    if secrets.compare_digest(current_password.encode(), new_password.encode()):
        raise HTTPException(422, "Escolha uma senha diferente da atual.")
    replacement = hash_password(new_password)
    with transaction() as c:
        user = one(
            c,
            "SELECT active FROM v48_users WHERE id=:user FOR UPDATE",
            user=actor["id"],
        )
        current = _credential(c, actor["id"])
        if not user["active"] or not current or current["password_hash"] != encoded:
            raise HTTPException(401, "Acesso alterado. Entre novamente.")
        _replace_password(c, actor["id"], replacement, False)
        return issue_session(c, actor["id"])
