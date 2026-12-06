"""Credential lifecycle against an isolated PostgreSQL database."""

from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from erp_docflow_api.v48 import db, passwords
from erp_docflow_api.v48.api import app
from erp_docflow_api.v48.security import issue_login_token

pytestmark = pytest.mark.postgres
PASSWORD = "A private test passphrase 2026!"
CHANGED = "A different private passphrase 2026!"


@pytest.fixture
def account(isolated_store):
    username = "test-" + uuid4().hex
    with db.transaction() as c:
        operator = db.one(c, "SELECT * FROM v48_users WHERE username='operador'")
        identifier = db.uid()
        db.execute(
            c,
            """INSERT INTO v48_users(id,tenant_id,name,username)
            VALUES(:id,:tenant,'Authentication test',:username)""",
            id=identifier,
            tenant=operator["tenant_id"],
            username=username,
        )
        db.execute(
            c,
            """INSERT INTO v48_memberships
            (tenant_id,user_id,company_id,role)
            SELECT tenant_id,:id,company_id,'admin' FROM v48_memberships
            WHERE user_id=:operator""",
            id=identifier,
            operator=operator["id"],
        )
        db.execute(c, "DELETE FROM v48_auth_attempts")
    passwords.set_operator_password(username, PASSWORD)
    return {"username": username, "id": identifier}


def sign_in(client, account, password=PASSWORD):
    return client.post(
        "/api/v48/auth/password",
        json={"username": account["username"], "password": password},
    )


def authorize(client):
    me = client.get("/api/v48/me")
    assert me.status_code == 200
    client.headers["X-CSRF-Token"] = me.json()["csrf"]
    return me.json()


def test_password_login_cookie_reload_logout_and_reentry(account):
    with TestClient(app, base_url="https://127.0.0.1") as client:
        response = sign_in(client, account)
        assert response.status_code == 200
        cookie = response.headers["set-cookie"].lower()
        assert (
            "secure" in cookie and "httponly" in cookie and "samesite=strict" in cookie
        )
        assert "max-age=43200" in cookie
        me = authorize(client)
        assert me["username"] == account["username"]
        assert not me["password_change_required"]
        assert "password_hash" not in str(me)
        assert client.get("/api/v48/me").status_code == 200
        assert client.post("/api/v48/auth/logout").status_code == 200
        assert client.get("/api/v48/me").status_code == 401
        assert sign_in(client, account).status_code == 200


def test_wrong_unknown_and_inactive_users_have_same_error(account):
    with TestClient(app, base_url="https://127.0.0.1") as client:
        wrong = sign_in(client, account, "invalid password").json()
        unknown = sign_in(client, {"username": "unknown"}, PASSWORD).json()
        with db.transaction() as c:
            db.execute(
                c, "UPDATE v48_users SET active=false WHERE id=:id", id=account["id"]
            )
        inactive = sign_in(client, account).json()
        assert wrong == unknown == inactive == {"detail": "Usuário ou senha inválidos."}
        assert client.get("/api/v48/me").status_code == 401


def test_rotation_revokes_other_sessions_and_old_access_links(account):
    with (
        TestClient(app, base_url="https://127.0.0.1") as first,
        TestClient(app, base_url="https://127.0.0.1") as other,
    ):
        assert sign_in(first, account).status_code == 200
        assert sign_in(other, account).status_code == 200
        authorize(first)
        with db.transaction() as c:
            token = issue_login_token(c, account["id"])
        assert (
            first.post(
                "/api/v48/auth/password/change",
                json={
                    "current_password": PASSWORD,
                    "new_password": CHANGED,
                },
            ).status_code
            == 200
        )
        assert first.get("/api/v48/me").status_code == 200
        assert other.get("/api/v48/me").status_code == 401
        assert sign_in(other, account).status_code == 401
        assert sign_in(other, account, CHANGED).status_code == 200
        assert (
            other.post("/api/v48/auth/login", json={"token": token}).status_code == 401
        )


def test_temporary_password_requires_change_before_business_data(account):
    passwords.set_operator_password(account["username"], PASSWORD, reset_required=True)
    with TestClient(app, base_url="https://127.0.0.1") as client:
        assert sign_in(client, account).status_code == 200
        me = authorize(client)
        assert me["password_change_required"]
        url = "/api/v48/state?company_id=" + me["companies"][0]["id"]
        assert client.get(url).status_code == 403
        assert (
            client.post(
                "/api/v48/auth/password/change",
                json={
                    "current_password": PASSWORD,
                    "new_password": CHANGED,
                },
            ).status_code
            == 200
        )
        assert not authorize(client)["password_change_required"]
        assert client.get(url).status_code == 200


def test_change_requires_current_password_csrf_and_matching_origin(account):
    with TestClient(app, base_url="https://127.0.0.1") as client:
        assert sign_in(client, account).status_code == 200
        payload = {"current_password": PASSWORD, "new_password": CHANGED}
        assert (
            client.post("/api/v48/auth/password/change", json=payload).status_code
            == 403
        )
        authorize(client)
        assert (
            client.post(
                "/api/v48/auth/password/change",
                json=payload,
                headers={"Origin": "https://unrelated.invalid"},
            ).status_code
            == 403
        )
        assert (
            client.post(
                "/api/v48/auth/password/change",
                json={
                    **payload,
                    "current_password": "incorrect",
                },
            ).status_code
            == 401
        )
        assert (
            client.post(
                "/api/v48/auth/password/change",
                json={
                    **payload,
                    "new_password": "short",
                },
            ).status_code
            == 422
        )
        assert (
            client.post(
                "/api/v48/auth/password/change",
                json={
                    **payload,
                    "new_password": PASSWORD,
                },
            ).status_code
            == 422
        )


def test_attempt_limit_is_committed_for_failed_and_parallel_requests(account):
    def wrong(_):
        with TestClient(app, base_url="https://127.0.0.1") as client:
            return sign_in(client, account, "bad password").status_code

    with ThreadPoolExecutor(max_workers=4) as pool:
        statuses = list(pool.map(wrong, range(12)))
    assert statuses.count(401) == 8
    assert statuses.count(429) == 4
    with db.transaction() as c:
        row = db.one(
            c,
            """SELECT attempts FROM v48_auth_attempts WHERE bucket=:bucket""",
            bucket=passwords._bucket("account", account["username"]),
        )
        assert row["attempts"] == 8
        db.execute(
            c,
            """UPDATE v48_auth_attempts
            SET window_started_at=now()-interval '16 minutes'""",
        )
    with TestClient(app, base_url="https://127.0.0.1") as client:
        assert sign_in(client, account).status_code == 200


def test_peer_limit_covers_username_spraying(account):
    with db.transaction() as c:
        db.execute(
            c,
            """INSERT INTO v48_auth_attempts(bucket,attempts)
            VALUES(:bucket,60)""",
            bucket=passwords._bucket("peer", "testclient"),
        )
    with TestClient(app, base_url="https://127.0.0.1") as client:
        assert sign_in(client, {"username": "unseen-" + uuid4().hex}).status_code == 429


def test_validation_does_not_echo_secrets_and_auth_body_is_bounded(account):
    secret = "Do not echo this sensitive test input"
    with TestClient(app, base_url="https://127.0.0.1") as client:
        response = client.post("/api/v48/auth/password", json={"password": secret})
        assert response.status_code == 422
        assert secret not in response.text
        assert (
            client.post(
                "/api/v48/auth/password",
                json={
                    "username": "x",
                    "password": "x" * 5000,
                },
            ).status_code
            == 413
        )
        assert sign_in(client, account).status_code == 200


def test_hashes_are_salted_and_unicode_passphrases_are_not_truncated(account):
    phrase = "Minha frase longa com café e espaços  "
    one = passwords.hash_password(phrase)
    two = passwords.hash_password(phrase)
    assert one.startswith("$argon2id$") and one != two and phrase not in one
    assert passwords._verify(one, phrase)
    assert not passwords._verify(one, phrase.strip())
    assert not passwords._verify(one, phrase + "extra")
    with db.transaction() as c:
        stored = db.one(
            c,
            """SELECT password_hash FROM v48_password_credentials
            WHERE user_id=:user""",
            user=account["id"],
        )["password_hash"]
    assert stored.startswith("$argon2id$") and PASSWORD not in stored


def test_operator_reset_invalidates_sessions(account):
    with TestClient(app, base_url="https://127.0.0.1") as client:
        assert sign_in(client, account).status_code == 200
        passwords.set_operator_password(
            account["username"], CHANGED, reset_required=True
        )
        assert client.get("/api/v48/me").status_code == 401
        assert sign_in(client, account).status_code == 401
        assert sign_in(client, account, CHANGED).status_code == 200
        assert authorize(client)["password_change_required"]
