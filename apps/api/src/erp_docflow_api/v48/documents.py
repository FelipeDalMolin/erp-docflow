"""Recoverable intake, immutable reviews and contextual document reads."""

import hashlib
from datetime import UTC, datetime
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from erp_docflow_api.files import VerifiedOriginalDescriptor
from erp_docflow_api.intake import IntakeFingerprint
from erp_docflow_api.persistence.postgresql.repositories import (
    FingerprintData,
    IdempotencyConflictError,
    MaterializationRepository,
    VerifiedOriginalData,
)

from . import storage
from .db import audit, engine, execute, jdump, one, rows, transaction, uid
from .security import scope, scoped_entity


def request_job(c, actor, company, document, provider, key, page=1):
    doc = scoped_entity(c, "v48_documents", company, document)
    existing = one(
        c,
        "SELECT * FROM v48_jobs WHERE company_id=:company AND request_key=:key",
        company=company,
        key=key,
    )
    if existing:
        if (
            str(existing["document_id"]) != str(document)
            or existing["provider"] != provider
            or existing["page"] != page
        ):
            raise HTTPException(
                409, "Chave de processamento já usada para outra solicitação."
            )
        return {"id": str(existing["id"])}
    identifier = uid()
    execute(
        c,
        (
            "INSERT INTO v48_jobs(id,company_id,document_id,document_ve"
            "rsion_id,requested_by,provider,page,request_key)\n        "
            "VALUES(:id,:company,:doc,:version,:actor,:provider,:page,:"
            "key)"
        ),
        id=identifier,
        company=company,
        doc=document,
        version=doc["version_id"],
        actor=actor["id"],
        provider=provider,
        page=page,
        key=key,
    )
    audit(
        c,
        actor,
        company,
        "ProcessingRequested",
        identifier,
        {"document_id": document, "provider": provider, "page": page},
    )
    return {"id": identifier}


def intake(
    actor,
    company,
    key,
    filename,
    advertised,
    data,
    source_kind="upload",
    source_ref=None,
):
    if not key or not 1 <= len(key) <= 128:
        raise HTTPException(422, "Chave de idempotência inválida.")
    try:
        mime = storage.identify(data)
        fingerprint = IntakeFingerprint(
            content_sha256=hashlib.sha256(data).hexdigest(),
            byte_size=len(data),
            advertised_mime=advertised,
            original_filename=filename,
        )
    except ValueError as e:
        raise HTTPException(422, str(e)) from None
    if advertised and advertised.split(";")[0].lower() not in (
        mime,
        "application/octet-stream",
    ):
        raise HTTPException(422, "MIME_MISMATCH: formato recebido difere do anunciado.")
    token = hashlib.sha256(f"{company}:{key}".encode()).hexdigest()
    tenant = UUID(str(actor["tenant_id"]))
    with transaction() as c:
        scope(c, actor, company, write=True)
    # Session advisory lock spans short durable saga transactions, never an AI call.
    with engine().connect().execution_options(isolation_level="AUTOCOMMIT") as guard:
        guard.execute(
            text("SELECT pg_advisory_lock(hashtextextended(:key,0))"), {"key": token}
        )
        try:
            with Session(engine()) as session, session.begin():
                repo = MaterializationRepository(
                    session, classification="private_evaluation"
                )
                record = repo.reserve_occurrence(
                    tenant_id=tenant,
                    actor_id=UUID(str(actor["id"])),
                    idempotency_key_digest=token,
                    correlation_id=UUID(uid()),
                ).occurrence
                record = repo.bind_or_compare_fingerprint(
                    occurrence_id=record.id,
                    tenant_id=tenant,
                    fingerprint=FingerprintData.from_domain(fingerprint),
                )
                if record.state == "COMPLETED":
                    existing = one(
                        session,
                        (
                            "SELECT id FROM v48_documents WHERE company_id=:company "
                            "AND id=:id"
                        ),
                        company=company,
                        id=record.document_envelope_id,
                    )
                    if not existing:
                        raise HTTPException(
                            409,
                            (
                                "Ocorrência concluída sem contexto; reconciliação "
                                "necessária."
                            ),
                        )
                    return {"id": str(existing["id"]), "replayed": True}
                if record.state in ("RESERVED", "FAILED_RETRYABLE"):
                    record = repo.transition_occurrence(
                        occurrence_id=record.id,
                        tenant_id=tenant,
                        target_state="RECEIVING",
                        expected_lock_version=record.lock_version,
                        candidate_storage_bucket=storage.bucket(),
                        candidate_storage_key=record.candidate_storage_key
                        or "originals/v1/" + uid(),
                    )
                if record.state not in ("RECEIVING", "STORED_UNVERIFIED", "VERIFIED"):
                    raise HTTPException(
                        409, "Ocorrência requer reconciliação antes de retomar."
                    )
                occurrence_id = record.id
                object_key = record.candidate_storage_key
            sha = storage.put_verified(object_key, data, mime)
            with Session(engine()) as session, session.begin():
                repo = MaterializationRepository(
                    session, classification="private_evaluation"
                )
                record = repo.get_occurrence_by_idempotency_key(
                    tenant_id=tenant, idempotency_key_digest=token
                )
                for previous, target in [
                    ("RECEIVING", "STORED_UNVERIFIED"),
                    ("STORED_UNVERIFIED", "VERIFIED"),
                ]:
                    if record.state == previous:
                        record = repo.transition_occurrence(
                            occurrence_id=record.id,
                            tenant_id=tenant,
                            target_state=target,
                            expected_lock_version=record.lock_version,
                        )
                descriptor = VerifiedOriginalDescriptor(
                    storage_bucket=storage.bucket(),
                    storage_key=object_key,
                    sha256=sha,
                    byte_size=len(data),
                    original_filename=filename,
                    advertised_mime_raw=advertised,
                    intake_detected_mime=mime,
                    verified_at=datetime.now(UTC),
                )
                result = repo.finalize_verified_original(
                    occurrence_id=occurrence_id,
                    tenant_id=tenant,
                    descriptor=VerifiedOriginalData.from_domain(descriptor),
                )
                document_id = str(result.envelope_id)
                execute(
                    session,
                    (
                        "INSERT INTO v48_documents(id,tenant_id,company_id,version_"
                        "id,file_id,title,source_kind,source_ref)\n                 "
                        "   VALUES(:id,:tenant,:company,:version,:file,:title,:kind"
                        ",:ref)"
                    ),
                    id=document_id,
                    tenant=tenant,
                    company=company,
                    version=result.version_id,
                    file=result.file_object.id,
                    title=filename,
                    kind=source_kind,
                    ref=source_ref,
                )
                request_job(
                    session,
                    actor,
                    company,
                    document_id,
                    "native",
                    "intake:" + document_id,
                )
                audit(
                    session,
                    actor,
                    company,
                    "DocumentReceived",
                    document_id,
                    {"source_kind": source_kind, "integrity": "VERIFIED"},
                )
                return {"id": document_id, "replayed": False}
        except IdempotencyConflictError:
            raise HTTPException(
                409, "Chave de envio já usada com outro arquivo ou metadados."
            ) from None
        finally:
            guard.execute(
                text("SELECT pg_advisory_unlock(hashtextextended(:key,0))"),
                {"key": token},
            )


def list_documents(c, company):
    return rows(
        c,
        (
            "SELECT d.*,f.byte_size,f.intake_detected_mime AS mime,\n   "
            "     (SELECT j.state FROM v48_jobs j WHERE "
            "j.document_id=d.id ORDER BY j.created_at DESC LIMIT 1) AS "
            "processing_state,\n        (SELECT count(*) FROM "
            "v48_documents other JOIN file_objects ofile ON "
            "ofile.id=other.file_id\n         WHERE "
            "other.company_id=d.company_id AND ofile.sha256=f.sha256 "
            "AND other.id<>d.id) AS duplicate_count\n        FROM "
            "v48_documents d JOIN file_objects f ON f.id=d.file_id "
            "WHERE d.company_id=:company ORDER BY d.created_at DESC"
        ),
        company=company,
    )


def detail(c, company, document):
    doc = scoped_entity(c, "v48_documents", company, document)
    file = one(
        c,
        (
            "SELECT sha256,byte_size,intake_detected_mime AS "
            "mime,original_filename_nfc AS filename FROM file_objects "
            "WHERE id=:id"
        ),
        id=doc["file_id"],
    )
    doc.update(file)
    doc["jobs"] = rows(
        c,
        (
            "SELECT * FROM v48_jobs WHERE company_id=:company AND "
            "document_id=:doc ORDER BY created_at DESC"
        ),
        company=company,
        doc=document,
    )
    doc["reviews"] = rows(
        c,
        (
            "SELECT r.*,u.name AS actor_name FROM v48_reviews r JOIN "
            "v48_users u ON u.id=r.actor_id WHERE "
            "r.company_id=:company AND r.document_id=:doc ORDER BY "
            "r.created_at DESC"
        ),
        company=company,
        doc=document,
    )
    doc["links"] = rows(
        c,
        (
            "SELECT l.*,coalesce(p.name,a.name,ct.title,o.title) AS "
            "target_name\n        FROM v48_links l LEFT JOIN "
            "v48_parties p ON p.id=l.party_id LEFT JOIN v48_assets a "
            "ON a.id=l.asset_id\n        LEFT JOIN v48_contracts ct ON "
            "ct.id=l.contract_id LEFT JOIN v48_obligations o ON "
            "o.id=l.obligation_id\n        WHERE l.company_id=:company "
            "AND l.document_id=:doc ORDER BY l.created_at DESC"
        ),
        company=company,
        doc=document,
    )
    return doc


def original(c, company, document):
    doc = scoped_entity(c, "v48_documents", company, document)
    file = one(c, "SELECT * FROM file_objects WHERE id=:id", id=doc["file_id"])
    return storage.read_verified(
        file["storage_key"], file["sha256"], file["byte_size"]
    ), file


def review(c, actor, company, document, payload):
    doc = scoped_entity(c, "v48_documents", company, document, lock=True)
    if payload["expected_version"] != doc["version"]:
        raise HTTPException(
            409, "O documento mudou em outra sessão. Recarregue antes de revisar."
        )
    job = None
    if payload.get("processing_job_id"):
        job = scoped_entity(c, "v48_jobs", company, payload["processing_job_id"])
        if str(job["document_id"]) != str(document) or str(
            job["document_version_id"]
        ) != str(doc["version_id"]):
            raise HTTPException(
                422, "A interpretação não pertence a esta versão documental."
            )
    for field, evidence in payload["fields"]["evidence"].items():
        if field not in {
            "amount_minor",
            "issued_on",
            "due_on",
            "counterparty",
            "description",
            "document_kind",
        }:
            raise HTTPException(422, "Campo de evidência não permitido.")
        if evidence["basis"] == "source":
            if not evidence.get("quote") or not evidence.get("page") or not job:
                raise HTTPException(
                    422, "Evidência exige interpretação, página e trecho verificável."
                )
            pages = (job.get("result") or {}).get("pages", [])
            texts = [
                p.get("text", "") for p in pages if p.get("page") == evidence["page"]
            ]
            if not any(evidence["quote"] in t for t in texts):
                raise HTTPException(
                    422, "Trecho não localizado na página da interpretação selecionada."
                )
    previous = one(
        c,
        (
            "SELECT id FROM v48_reviews WHERE company_id=:company AND "
            "document_id=:doc ORDER BY created_at DESC LIMIT 1"
        ),
        company=company,
        doc=document,
    )
    identifier = uid()
    execute(
        c,
        (
            "INSERT INTO v48_reviews(id,company_id,document_id,actor_id"
            ",decision,fields,note,purpose,source_version_id,processing"
            "_job_id,predecessor_id)\n        "
            "VALUES(:id,:company,:doc,:actor,:decision,CAST(:fields AS "
            "jsonb),:note,'document_understanding',:version,:job,:previ"
            "ous)"
        ),
        id=identifier,
        company=company,
        doc=document,
        actor=actor["id"],
        decision=payload["decision"],
        fields=jdump(payload["fields"]),
        note=payload["note"],
        version=doc["version_id"],
        job=payload.get("processing_job_id"),
        previous=previous["id"] if previous else None,
    )
    execute(
        c,
        (
            "UPDATE v48_documents SET "
            "review_state=:state,version=version+1 WHERE id=:id AND "
            "company_id=:company"
        ),
        state=payload["decision"],
        id=document,
        company=company,
    )
    audit(
        c,
        actor,
        company,
        "DocumentReviewed",
        document,
        {
            "review_id": identifier,
            "decision": payload["decision"],
            "financial_effect": False,
        },
    )
    return {
        "id": identifier,
        "document_id": str(document),
        "version": doc["version"] + 1,
    }
