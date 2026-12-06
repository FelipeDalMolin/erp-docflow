"""Workspace recovery keeps classification, context and financial authority separate."""

from uuid import uuid4

import pytest

from erp_docflow_api.v48 import db

pytestmark = pytest.mark.postgres


def post(client, company, path, payload, expected=200, key=None):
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


def test_classification_is_scoped_versioned_exact_and_never_settles(client, company):
    account = post(
        client, company, "/register/accounts", {"name": "Classification account"}
    )["id"]
    category = post(
        client,
        company,
        "/register/categories",
        {
            "name": "Services",
            "family": "Operating costs",
            "direction": "payable",
            "valid_from": "2026-01-01",
        },
    )["id"]
    response = client.post(
        "/api/v48/imports/preview",
        params={"company_id": company, "account_id": account},
        files={
            "file": (
                "classification.csv",
                b"Data;Historico;Valor;Saldo;ID\n03/12/2026;Source;-100,01;899,99;classification-1\n",
                "text/csv",
            )
        },
    )
    assert response.status_code == 200, response.text[:500]
    batch = response.json()
    post(client, company, "/imports/" + batch["id"] + "/confirm", {})
    before = state(client, company)
    movement = before["movements"][0]
    path = "/movements/" + movement["id"] + "/classification"
    payload = {
        "expected_version": 0,
        "status": "reviewed",
        "lines": [
            {
                "amount_minor": 10000,
                "category_id": category,
                "purpose": "expense",
                "competence": "2026-12-01",
            }
        ],
    }
    post(client, company, path, payload, expected=422)
    payload["lines"][0]["amount_minor"] = 10001
    key = uuid4().hex
    result = post(client, company, path, payload, key=key)
    assert post(client, company, path, payload, key=key) == result
    after = state(client, company)
    assert after["movements"] == before["movements"]
    assert after["settlements"] == after["matches"] == after["allocations"] == []
    assert after["movement_classifications"][0]["status"] == "reviewed"
    assert len(after["movement_classification_lines"]) == 1
    assert after["categories"][0]["family"] == "Operating costs"
    post(client, company, path, payload, expected=409)
    payload["expected_version"] = 1
    payload["lines"][0]["asset_id"] = str(uuid4())
    post(client, company, path, payload, expected=404)
    assert state(client, company)["movement_classifications"][0]["version"] == 1
    del payload["lines"][0]["asset_id"]
    assets = [
        post(client, company, "/register/assets", {"name": name, "kind": "other"})["id"]
        for name in ("Source asset", "Unrelated asset")
    ]
    contract = post(
        client,
        company,
        "/register/contracts",
        {
            "title": "Source contract",
            "asset_id": assets[0],
            "direction": "payable",
            "amount_minor": 10001,
            "starts_on": "2026-01-01",
            "due_day": 10,
        },
    )["id"]
    payload["lines"][0].update(asset_id=assets[1], contract_id=contract)
    post(client, company, path, payload, expected=422)
    assert state(client, company)["movement_classifications"][0]["version"] == 1
    del payload["lines"][0]["asset_id"]
    del payload["lines"][0]["contract_id"]
    payload["status"] = "draft"
    payload["lines"][0]["amount_minor"] = 5000
    post(client, company, path, payload)
    final = state(client, company)
    assert final["movement_classifications"][0]["version"] == 2
    assert len([a for a in final["audit"] if a["event"] == "MovementClassified"]) == 2


def test_task_keeps_typed_charge_context_and_read_state_exposes_real_sources(
    client, company
):
    parent = post(
        client,
        company,
        "/obligations",
        {
            "title": "Context source",
            "direction": "payable",
            "competence": "2026-12-01",
            "charges": [{"amount_minor": 9000, "due_on": "2026-12-10"}],
        },
    )
    current = state(client, company)
    charge = current["charges"][0]["id"]
    task = post(
        client,
        company,
        "/register/tasks",
        {"title": "Follow up source", "due_on": "2026-12-08", "charge_id": charge},
    )["id"]
    assert (
        next(t for t in state(client, company)["tasks"] if t["id"] == task)["charge_id"]
        == charge
    )
    post(
        client,
        company,
        "/register/tasks",
        {"title": "Wrong scope", "charge_id": str(uuid4())},
        expected=404,
    )
    post(
        client,
        company,
        "/settlements",
        {
            "direction": "payable",
            "happened_on": "2026-12-08",
            "method": "cash",
            "note": "Test source",
            "allocations": [{"charge_id": charge, "amount_minor": 4000}],
            "movement_ids": [],
        },
    )
    final = state(client, company)
    assert final["allocations"][0]["charge_id"] == charge
    assert final["allocations"][0]["amount_minor"] == 4000
    with db.transaction() as c:
        assert (
            db.one(
                c,
                "SELECT count(*) AS n FROM v48_tasks WHERE company_id=:company",
                company=company,
            )["n"]
            == 1
        )
    assert parent["id"] == final["obligations"][0]["id"]
