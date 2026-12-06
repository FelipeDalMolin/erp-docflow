"""API invariants against PostgreSQL, S3 and a private real-source PDF."""

import hashlib
import io
import json
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4
from zipfile import ZipFile

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import DBAPIError

from erp_docflow_api.v48 import db, storage, worker
from erp_docflow_api.v48.api import app

pytestmark = pytest.mark.postgres


def post(client, company, path, payload=None, key=None, expected=200):
    response = client.post(
        "/api/v48" + path,
        params={"company_id": company},
        headers={"Idempotency-Key": key or uuid4().hex},
        json=payload,
    )
    assert response.status_code == expected, response.text[:500]
    return response.json()


def state(client, company):
    response = client.get("/api/v48/state", params={"company_id": company})
    assert response.status_code == 200, response.text[:500]
    return response.json()


def obligation(client, company, amount=10001, **extra):
    return post(
        client,
        company,
        "/obligations",
        {
            "title": "Acceptance principal",
            "direction": "payable",
            "competence": "2026-10-01",
            "charges": [{"amount_minor": amount, "due_on": "2026-10-20"}],
            **extra,
        },
    )


def upload(client, company, content, key=None):
    return client.post(
        "/api/v48/documents",
        params={"company_id": company},
        headers={"Idempotency-Key": key or uuid4().hex},
        files={"file": ("source.pdf", content, "application/pdf")},
    )


def settlement(client, company, charge, amount, **extra):
    return post(
        client,
        company,
        "/settlements",
        {
            "direction": "payable",
            "happened_on": "2026-10-20",
            "method": "cash",
            "note": "Software acceptance",
            "allocations": [{"charge_id": charge, "amount_minor": amount}],
            "movement_ids": [],
            **extra,
        },
    )


def test_auth_scope_csrf_and_viewer(client, company):
    with TestClient(app, base_url="http://127.0.0.1") as anonymous:
        assert anonymous.get("/api/v48/me").status_code == 401
        assert (
            anonymous.post(
                "/api/v48/auth/login",
                json={"token": "x" * 30},
                headers={"Origin": "https://unrelated.invalid"},
            ).status_code
            == 403
        )
    assert (
        client.get("/api/v48/state", params={"company_id": str(uuid4())}).status_code
        == 404
    )
    assert (
        client.post(
            "/api/v48/register/parties",
            params={"company_id": company},
            json={"name": "A"},
            headers={"X-CSRF-Token": "wrong", "Idempotency-Key": uuid4().hex},
        ).status_code
        == 403
    )
    actor = client.get("/api/v48/me").json()["id"]
    with db.transaction() as c:
        db.execute(
            c,
            (
                "UPDATE v48_memberships SET role='viewer' WHERE user_id=:u "
                "AND company_id=:company"
            ),
            u=actor,
            company=company,
        )
    post(client, company, "/register/parties", {"name": "Denied"}, expected=403)
    assert state(client, company)["role"] == "viewer"


def test_actual_document_roundtrip_idempotency_and_scope(
    client, company, real_document
):
    key = uuid4().hex
    first = upload(client, company, real_document, key)
    assert first.status_code == 200, first.text[:300]
    identifier = first.json()["id"]
    second = upload(client, company, real_document, key)
    assert second.json() == {"id": identifier, "replayed": True}
    assert upload(client, company, real_document + b"\n", key).status_code == 409
    get = client.get(
        "/api/v48/documents/" + identifier + "/original", params={"company_id": company}
    )
    assert get.content == real_document
    assert get.headers["x-content-sha256"] == hashlib.sha256(real_document).hexdigest()
    other = post(client, company, "/companies", {"name": "Other scope"})["id"]
    assert (
        client.get(
            "/api/v48/documents/" + identifier + "/original",
            params={"company_id": other},
        ).status_code
        == 404
    )
    duplicate = upload(client, company, real_document)
    assert duplicate.json()["id"] != identifier
    current = state(client, company)
    assert len(current["documents"]) == 2
    assert all(d["duplicate_count"] == 1 for d in current["documents"])
    assert not current["obligations"] and not current["settlements"]
    with db.transaction() as c:
        db.execute(
            c,
            "UPDATE v48_jobs SET state='cancelled' WHERE company_id=:company",
            company=company,
        )


def test_review_evidence_conflict_generated_pdf_and_explicit_recognition(
    client, company, real_document
):
    identifier = upload(client, company, real_document).json()["id"]
    review = {
        "expected_version": 1,
        "decision": "accepted",
        "note": "Explicit review against original",
        "fields": {"description": "Acceptance review", "amount_minor": 12345},
    }
    accepted = post(client, company, "/documents/" + identifier + "/review", review)
    assert not state(client, company)["obligations"]
    post(client, company, "/documents/" + identifier + "/review", review, expected=409)
    forged = {
        **review,
        "expected_version": 2,
        "fields": {
            "evidence": {
                "description": {"basis": "source", "page": 1, "quote": "Never observed"}
            }
        },
    }
    post(client, company, "/documents/" + identifier + "/review", forged, expected=422)
    generated = post(
        client,
        company,
        "/documents/generate",
        {"review_id": accepted["id"], "title": "Conferência de aceitação"},
    )
    pdf = client.get(
        "/api/v48/documents/" + generated["id"] + "/original",
        params={"company_id": company},
    )
    from pypdf import PdfReader

    text = "".join(p.extract_text() for p in PdfReader(io.BytesIO(pdf.content)).pages)
    assert "123,45" in text and "não comprova pagamento" in text
    item = obligation(
        client,
        company,
        12345,
        source_document_id=identifier,
        source_review_id=accepted["id"],
    )
    again = obligation(
        client,
        company,
        12345,
        source_document_id=identifier,
        source_review_id=accepted["id"],
    )
    assert again["id"] == item["id"] and len(state(client, company)["obligations"]) == 1
    post(
        client, company, "/documents/" + identifier + "/process", {"provider": "native"}
    )
    detail = client.get(
        "/api/v48/documents/" + identifier, params={"company_id": company}
    ).json()
    assert (
        detail["reviews"][0]["id"] == accepted["id"]
        and detail["review_state"] == "accepted"
    )
    with db.transaction() as c:
        db.execute(
            c,
            "UPDATE v48_jobs SET state='cancelled' WHERE company_id=:company",
            company=company,
        )


def test_financial_centavos_partial_reversal_concurrency_and_history(client, company):
    for value in (True, 100.5, "100"):
        post(
            client,
            company,
            "/obligations",
            {
                "title": "Invalid",
                "direction": "payable",
                "competence": "2026-10-01",
                "charges": [{"amount_minor": value, "due_on": "2026-10-20"}],
            },
            expected=422,
        )
    charge = obligation(client, company)["charges"][0]
    result = settlement(client, company, charge, 3001)
    assert state(client, company)["charges"][0]["balance_minor"] == 7000
    post(
        client,
        company,
        "/settlements/" + result["id"] + "/reverse",
        {"happened_on": "2026-10-21", "reason": "Correction"},
    )
    post(
        client,
        company,
        "/settlements/" + result["id"] + "/reverse",
        {"happened_on": "2026-10-21", "reason": "Duplicate"},
        expected=409,
    )
    assert state(client, company)["charges"][0]["balance_minor"] == 10001
    cookies = dict(client.cookies)
    headers = {"X-CSRF-Token": client.headers["X-CSRF-Token"]}

    def race(_):
        with TestClient(
            app, base_url="http://127.0.0.1", cookies=cookies, headers=headers
        ) as session:
            return session.post(
                "/api/v48/settlements",
                params={"company_id": company},
                headers={"Idempotency-Key": uuid4().hex},
                json={
                    "direction": "payable",
                    "happened_on": "2026-10-22",
                    "method": "compensation",
                    "note": "Concurrent acceptance",
                    "allocations": [{"charge_id": charge, "amount_minor": 7000}],
                },
            ).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        codes = list(pool.map(race, range(2)))
    assert sorted(codes) == [200, 409]
    assert state(client, company)["charges"][0]["balance_minor"] == 3001
    report = client.get(
        "/api/v48/reports",
        params={"company_id": company, "start": "2026-10-01", "end": "2026-10-31"},
    ).json()
    assert report["totals"]["cash"]["net_minor"] == 0
    assert report["totals"]["recognition"]["net_minor"] == -10001
    with pytest.raises(DBAPIError), db.transaction() as c:
        db.execute(
            c, "DELETE FROM v48_settlements WHERE company_id=:company", company=company
        )


def test_bank_confirm_duplicates_group_transfer_and_closing(client, company):
    account = post(client, company, "/register/accounts", {"name": "Acceptance A"})[
        "id"
    ]
    account2 = post(client, company, "/register/accounts", {"name": "Acceptance B"})[
        "id"
    ]

    def prepare(account, data):
        response = client.post(
            "/api/v48/imports/preview",
            params={"company_id": company, "account_id": account},
            files={"file": ("acceptance.csv", data.encode("cp1252"), "text/csv")},
        )
        assert response.status_code == 200, response.text[:400]
        return response.json()

    data = (
        "Data;Histórico;Valor;Saldo;ID\n20/10/2026;Fornecedor;-100,0"
        "1;899,99;a1\n21/10/2026;Transferencia;-50,00;849,99;a2\ninva"
        "lid;erro;1,00;;err\n"
    )
    batch = prepare(account, data)
    assert len(batch["errors"]) == 1 and not state(client, company)["movements"]
    post(client, company, "/imports/" + batch["id"] + "/confirm", {}, expected=422)
    imported = post(
        client,
        company,
        "/imports/" + batch["id"] + "/confirm",
        {"allow_exclusions": True},
    )
    assert imported["created"] == 2
    again = prepare(account, data + "22/10/2026;Extra;-1,00;848,99;a3\n")
    assert sum(r["duplicate"] for r in again["rows"]) == 2
    conflict = prepare(
        account, "Data;Histórico;Valor;ID\n20/10/2026;Fornecedor;-100,02;a1\n"
    )
    post(client, company, "/imports/" + conflict["id"] + "/confirm", {}, expected=409)
    credit = prepare(
        account2,
        "Data;Histórico;Valor;Saldo;ID\n21/10/2026;Transferencia;50,00;50,00;b1\n",
    )
    post(client, company, "/imports/" + credit["id"] + "/confirm", {})
    current = state(client, company)
    debit = next(m for m in current["movements"] if m["amount_minor"] == -5000)
    incoming = next(m for m in current["movements"] if m["amount_minor"] == 5000)
    post(
        client,
        company,
        "/transfers",
        {
            "debit_id": debit["id"],
            "credit_id": incoming["id"],
            "note": "Internal transfer",
        },
    )
    post(
        client,
        company,
        "/closings",
        {"period": "2026-10-01", "note": "Pending movement"},
        expected=409,
    )
    charge1 = obligation(client, company, 6000)["charges"][0]
    charge2 = obligation(client, company, 4001)["charges"][0]
    movement = next(m for m in current["movements"] if m["amount_minor"] == -10001)
    settlement(
        client, company, charge1, 6000, method="bank", movement_ids=[movement["id"]]
    )
    settlement(
        client, company, charge2, 4001, method="bank", movement_ids=[movement["id"]]
    )
    closing = post(
        client, company, "/closings", {"period": "2026-10-01", "note": "All reconciled"}
    )
    package = client.get(
        "/api/v48/closings/" + closing["id"] + "/package",
        params={"company_id": company},
    )
    assert package.status_code == 200
    with ZipFile(io.BytesIO(package.content)) as z:
        manifest = json.loads(z.read("manifest.json"))
        assert (
            hashlib.sha256(z.read("snapshot.json")).hexdigest()
            == manifest["snapshot_sha256"]
        )
        snapshot = json.loads(z.read("snapshot.json"))
        assert snapshot["totals"]["cash"]["net_minor"] == -10001
    post(
        client,
        company,
        "/obligations",
        {
            "title": "Blocked",
            "direction": "payable",
            "competence": "2026-10-02",
            "charges": [{"amount_minor": 1, "due_on": "2026-11-01"}],
        },
        expected=409,
    )
    post(
        client,
        company,
        "/closings/" + closing["id"] + "/reopen",
        {"happened_on": "2026-11-01", "reason": "Explicit recheck"},
    )
    assert (
        client.get(
            "/api/v48/closings/" + closing["id"] + "/package",
            params={"company_id": company},
        ).content
        == package.content
    )


def test_contract_forecast_split_task_and_command_replay(client, company):
    contract = {
        "title": "Monthly agreement",
        "direction": "payable",
        "amount_minor": 70001,
        "starts_on": "2026-01-01",
        "due_day": 31,
    }
    identifier = post(client, company, "/register/contracts", contract)["id"]
    occurrence = post(
        client,
        company,
        "/contracts/" + identifier + "/generate",
        {"period": "2026-02-01"},
    )
    post(
        client,
        company,
        "/contracts/" + identifier + "/amend",
        {
            **contract,
            "amount_minor": 80001,
            "expected_version": 1,
            "reason": "New terms",
        },
    )
    repeated = post(
        client,
        company,
        "/contracts/" + identifier + "/generate",
        {"period": "2026-02-01"},
    )
    assert repeated["id"] == occurrence["id"]
    charge = state(client, company)["charges"][0]
    assert charge["due_on"] == "2026-02-28" and charge["amount_minor"] == 70001
    category = post(
        client,
        company,
        "/register/categories",
        {"name": "Acceptance", "valid_from": "2026-01-01"},
    )["id"]
    post(
        client,
        company,
        "/charges/" + charge["id"] + "/split",
        {
            "expected_version": 1,
            "items": [{"category_id": category, "amount_minor": 70000}],
        },
        expected=422,
    )
    post(
        client,
        company,
        "/charges/" + charge["id"] + "/split",
        {
            "expected_version": 1,
            "items": [{"category_id": category, "amount_minor": 70001}],
        },
    )
    post(
        client,
        company,
        "/charges/" + charge["id"] + "/split",
        {
            "expected_version": 1,
            "items": [{"category_id": category, "amount_minor": 70001}],
        },
        expected=409,
    )
    forecast = post(
        client,
        company,
        "/register/forecasts",
        {
            "title": "Expected",
            "direction": "receivable",
            "amount_minor": 123,
            "expected_on": "2026-11-01",
        },
    )["id"]
    first = post(client, company, "/forecasts/" + forecast + "/convert")
    assert (
        post(client, company, "/forecasts/" + forecast + "/convert")["id"]
        == first["id"]
    )
    key = uuid4().hex
    task = post(
        client, company, "/register/tasks", {"title": "Acceptance task"}, key=key
    )
    assert (
        post(client, company, "/register/tasks", {"title": "Acceptance task"}, key=key)
        == task
    )
    post(
        client,
        company,
        "/register/tasks",
        {"title": "Changed request"},
        key=key,
        expected=409,
    )
    post(
        client,
        company,
        "/tasks/" + task["id"] + "/status",
        {"status": "done", "expected_version": 1},
    )
    assert (
        len(state(client, company)["obligations"]) == 2
        and not state(client, company)["settlements"]
    )


def test_lease_recovery_and_fencing(client, company, real_document):
    identifier = upload(client, company, real_document).json()["id"]
    first = worker.claim()
    assert str(first["document_id"]) == identifier
    with db.transaction() as c:
        db.execute(
            c,
            "UPDATE v48_jobs SET lease_until=now()-interval '1 second' WHERE id=:id",
            id=first["id"],
        )
    second = worker.claim()
    assert (
        second["id"] == first["id"]
        and second["worker_token"] != first["worker_token"]
        and second["attempts"] == 2
    )
    worker.complete(first, "completed", {"stale": True}, {})
    assert state(client, company)["jobs"][0]["state"] == "running"
    worker.complete(
        second,
        "completed",
        {"accepted": False, "financial_effects": False},
        {"test": "fencing"},
    )
    assert state(client, company)["jobs"][0]["state"] == "completed"
    with db.transaction() as c:
        assert (
            db.one(
                c,
                "SELECT count(*) AS n FROM v48_attempts WHERE job_id=:id",
                id=first["id"],
            )["n"]
            == 1
        )


def test_body_size_and_storage_integrity(client, company):
    response = client.post(
        "/api/v48/documents",
        params={"company_id": company},
        headers={"Content-Length": str(23 * 1024**2)},
        content=b"",
    )
    assert response.status_code == 413
    key = "tests/" + uuid4().hex
    digest = storage.put_verified(
        key, b"%PDF-real-placeholder-for-byte-test", "application/pdf"
    )
    with pytest.raises(ValueError, match="STORAGE_INTEGRITY_MISMATCH"):
        storage.put_verified(key, b"%PDF-modified", "application/pdf")
    assert storage.read_verified(key, digest, 35).startswith(b"%PDF")


def test_source_navigation_and_rereview_cannot_duplicate_recognition(
    client, company, real_document
):
    identifier = upload(client, company, real_document).json()["id"]
    party = post(client, company, "/register/parties", {"name": "Source navigation"})[
        "id"
    ]
    post(
        client,
        company,
        "/documents/" + identifier + "/links",
        {
            "party_id": party,
            "evidence": {"basis": "manual"},
            "note": "Confirmed by operator",
        },
    )
    linked = client.get(
        "/api/v48/entities/parties/" + party, params={"company_id": company}
    )
    assert linked.status_code == 200
    assert linked.json()["sources"][0]["document_id"] == identifier
    first = post(
        client,
        company,
        "/documents/" + identifier + "/review",
        {
            "expected_version": 1,
            "decision": "accepted",
            "note": "First review",
            "fields": {},
        },
    )
    recognized = obligation(
        client, company, source_document_id=identifier, source_review_id=first["id"]
    )
    second = post(
        client,
        company,
        "/documents/" + identifier + "/review",
        {
            "expected_version": 2,
            "decision": "accepted",
            "note": "Recheck",
            "fields": {},
        },
    )
    assert (
        obligation(
            client,
            company,
            source_document_id=identifier,
            source_review_id=second["id"],
        )["id"]
        == recognized["id"]
    )
    assert len(state(client, company)["obligations"]) == 1
    with db.transaction() as c:
        db.execute(
            c,
            "UPDATE v48_jobs SET state='cancelled' WHERE company_id=:company",
            company=company,
        )


def test_database_party_guard_and_closing_snapshot_guard(client, company):
    with db.transaction() as c:
        tenant, party = str(uuid4()), str(uuid4())
        db.execute(
            c, "INSERT INTO v48_tenants(id,name) VALUES(:id,'Other tenant')", id=tenant
        )
        db.execute(
            c,
            (
                "INSERT INTO v48_parties(id,tenant_id,name,kind) "
                "VALUES(:id,:tenant,'Private','organization')"
            ),
            id=party,
            tenant=tenant,
        )
    post(
        client,
        company,
        "/register/contracts",
        {
            "title": "Cross tenant",
            "direction": "payable",
            "amount_minor": 1,
            "starts_on": "2026-01-01",
            "due_day": 1,
            "party_id": party,
        },
        expected=422,
    )
    with pytest.raises(DBAPIError), db.transaction() as c:
        db.execute(
            c,
            (
                "INSERT INTO v48_contracts(id,company_id,title,party_id,direc"
                "tion,amount_minor,starts_on,due_day) "
                "VALUES(:id,:company,'Forbidden',:party,'payable',1,'2026-01-"
                "01',1)"
            ),
            id=str(uuid4()),
            company=company,
            party=party,
        )
    closing = post(
        client,
        company,
        "/closings",
        {"period": "2026-10-01", "note": "Empty reviewed period"},
    )
    with pytest.raises(DBAPIError), db.transaction() as c:
        db.execute(
            c,
            "UPDATE v48_closings SET snapshot='{}'::jsonb WHERE id=:id",
            id=closing["id"],
        )
    with pytest.raises(DBAPIError), db.transaction() as c:
        db.execute(c, "DELETE FROM v48_closings WHERE id=:id", id=closing["id"])
    response = client.post(
        "/api/v48/documents",
        params={"company_id": company},
        content=(b"x" * 1024**2 for _ in range(23)),
        headers={"Transfer-Encoding": "chunked"},
    )
    assert response.status_code == 413
