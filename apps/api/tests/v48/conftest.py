"""Private integration fixtures: new database and bucket, never operator data."""

import json
import os
from pathlib import Path
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url

from erp_docflow_api.configuration import get_database_url
from erp_docflow_api.v48 import db, storage
from erp_docflow_api.v48.cli import bootstrap
from erp_docflow_api.v48.security import issue_login_token


@pytest.fixture(scope="module")
def isolated_store():
    if os.environ.get("DOCFLOW_V48_TEST_S3") != "1":
        pytest.skip("Explicit private PostgreSQL + S3 integration opt-in required")
    url = make_url(get_database_url())
    database = "docflow_v48_test_" + uuid4().hex
    bucket = "docflow-v48-test-" + uuid4().hex
    admin = create_engine(
        url.set(database="postgres"), isolation_level="AUTOCOMMIT", hide_parameters=True
    )
    previous = {
        key: os.environ.get(key)
        for key in ("ERP_DOCFLOW_DATABASE_NAME", "DOCFLOW_V48_S3_BUCKET")
    }
    with admin.connect() as c:
        c.exec_driver_sql(f'CREATE DATABASE "{database}"')
    os.environ["ERP_DOCFLOW_DATABASE_NAME"] = database
    os.environ["DOCFLOW_V48_S3_BUCKET"] = bucket
    db.engine.cache_clear()
    config = Config(str(Path(__file__).resolve().parents[2] / "alembic.ini"))
    command.upgrade(config, "head")
    command.upgrade(config, "head")
    bootstrap()
    yield
    db.engine().dispose()
    db.engine.cache_clear()
    assert database.startswith("docflow_v48_test_") and bucket.startswith(
        "docflow-v48-test-"
    )
    s3 = storage.client()
    for page in s3.get_paginator("list_object_versions").paginate(Bucket=bucket):
        versions = [
            {"Key": v["Key"], "VersionId": v["VersionId"]}
            for k in ("Versions", "DeleteMarkers")
            for v in page.get(k, [])
        ]
        if versions:
            s3.delete_objects(Bucket=bucket, Delete={"Objects": versions})
    s3.delete_bucket(Bucket=bucket)
    with admin.connect() as c:
        c.exec_driver_sql(
            "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=%s",
            (database,),
        )
        c.exec_driver_sql(f'DROP DATABASE "{database}"')
    admin.dispose()
    for key, value in previous.items():
        if value is None:
            os.environ.pop(key, None)
        else:
            os.environ[key] = value


@pytest.fixture
def client(isolated_store):
    from erp_docflow_api.v48.api import app

    with TestClient(app, base_url="http://127.0.0.1") as client:
        with db.transaction() as c:
            user = db.one(c, "SELECT * FROM v48_users WHERE username='operador'")
            token = issue_login_token(c, user["id"])
        assert (
            client.post("/api/v48/auth/login", json={"token": token}).status_code == 200
        )
        me = client.get("/api/v48/me").json()
        client.headers["X-CSRF-Token"] = me["csrf"]
        yield client


@pytest.fixture
def company(client):
    existing = client.get("/api/v48/me").json()["companies"][0]["id"]
    response = client.post(
        "/api/v48/companies",
        params={"company_id": existing},
        headers={"Idempotency-Key": uuid4().hex},
        json={"name": "Software acceptance " + uuid4().hex[:8]},
    )
    assert response.status_code == 200, response.text
    return response.json()["id"]


@pytest.fixture
def real_document():
    path = os.environ.get("DOCFLOW_V48_TEST_CORPUS")
    if not path:
        pytest.skip("Private real-corpus path is not configured")
    profile = Path(path)
    corpus = json.loads(profile.read_text())
    item = corpus["corpus"][0]
    content = (profile.parent / item["file"]).read_bytes()
    return content
