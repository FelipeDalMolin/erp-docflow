"""Reverse source navigation through closed, domain-owned relationships."""

from urllib.parse import quote
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response

from . import business, storage
from .db import one, rows, transaction
from .security import current_actor, scope, scoped_entity

router = APIRouter(prefix="/api/v48")


@router.get("/entities/{kind}/{identifier}")
def entity(kind: str, identifier: UUID, company_id: UUID, actor=Depends(current_actor)):
    kinds = {
        "parties": ("v48_parties", "party_id"),
        "assets": ("v48_assets", "asset_id"),
        "contracts": ("v48_contracts", "contract_id"),
    }
    if kind not in kinds:
        raise HTTPException(404, "Tipo de ficha indisponível.")
    table, field = kinds[kind]
    with transaction() as c:
        scope(c, actor, company_id)
        if kind == "parties":
            business.assert_party(c, actor, identifier)
            record = one(c, "SELECT * FROM v48_parties WHERE id=:id", id=identifier)
        else:
            record = scoped_entity(c, table, company_id, identifier)
        sources = rows(
            c,
            f"""SELECT l.*,d.title AS document_title FROM v48_links l
            JOIN v48_documents d ON d.id=l.document_id
            WHERE l.company_id=:company AND l.{field}=:id
            ORDER BY l.created_at DESC""",
            company=company_id,
            id=identifier,
        )
        obligations = rows(
            c,
            f"""SELECT * FROM v48_obligations
            WHERE company_id=:company AND {field}=:id
            ORDER BY competence DESC""",
            company=company_id,
            id=identifier,
        )
        versions = (
            rows(
                c,
                """SELECT * FROM v48_contract_versions
            WHERE company_id=:company AND contract_id=:id ORDER BY version DESC""",
                company=company_id,
                id=identifier,
            )
            if kind == "contracts"
            else []
        )
    return {
        "entity": record,
        "sources": sources,
        "obligations": obligations,
        "versions": versions,
    }


@router.get("/imports/{identifier}/original")
def original_statement(
    identifier: UUID, company_id: UUID, actor=Depends(current_actor)
):
    with transaction() as c:
        scope(c, actor, company_id)
        batch = scoped_entity(c, "v48_imports", company_id, identifier)
    key = "imports/v1/" + str(identifier)
    metadata = storage.client().head_object(Bucket=storage.bucket(), Key=key)
    data = storage.read_verified(key, batch["digest"], metadata["ContentLength"])
    return Response(
        data,
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": "attachment; filename*=UTF-8''"
            + quote(batch["filename"]),
            "X-Content-SHA256": batch["digest"],
        },
    )
