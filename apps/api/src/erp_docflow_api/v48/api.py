"""Private v48 HTTP application: one origin, persistent ERP and source review."""

import csv
import hashlib
import io
import os
import zipfile
from datetime import date
from pathlib import Path
from urllib.parse import quote
from uuid import UUID
from xml.sax.saxutils import escape

from fastapi import (
    Depends,
    FastAPI,
    File,
    Header,
    HTTPException,
    Request,
    Response,
    UploadFile,
)
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import Field, SecretStr
from sqlalchemy.exc import IntegrityError
from starlette.middleware.trustedhost import TrustedHostMiddleware

from . import banking, business, documents, passwords, schemas, storage
from .boundary import BodyLimitMiddleware
from .db import audit, execute, jdump, one, rows, transaction, uid
from .pdf_fields import display as display_review_field
from .relations import router as relations_router
from .security import command, current_actor, login, scope, scoped_entity, token_hash

app = FastAPI(
    title="ERP DocFlow v48",
    version="0.48.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)
app.add_middleware(
    TrustedHostMiddleware,
    allowed_hosts=os.environ.get(
        "DOCFLOW_V48_ALLOWED_HOSTS", "127.0.0.1,localhost,testserver"
    ).split(","),
)
app.add_middleware(BodyLimitMiddleware)


@app.middleware("http")
async def request_boundary(request, call_next):
    if request.method not in ("GET", "HEAD"):
        origin = request.headers.get("origin")
        expected = f"{request.url.scheme}://{request.headers.get('host', '')}"
        if origin and origin != expected:
            return JSONResponse(
                {"detail": "Origem de requisição não autorizada."}, status_code=403
            )
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Cache-Control"] = "no-store"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; script-src 'self'; style-src 'self' "
        "'unsafe-inline'; img-src 'self' data: blob:; frame-src "
        "'self' blob:; object-src 'none'; connect-src 'self'; "
        "worker-src 'self' blob:; frame-ancestors 'self'; base-uri 'none'; form-action "
        "'self'"
    )
    return response


@app.exception_handler(RequestValidationError)
async def invalid_request(request, exc):
    if request.url.path.startswith("/api/v48/auth/"):
        return JSONResponse({"detail": "Dados de acesso inválidos."}, status_code=422)
    return await request_validation_exception_handler(request, exc)


@app.exception_handler(IntegrityError)
async def constraint_error(request, exc):
    return JSONResponse(
        {
            "detail": (
                "Registro conflitante ou vínculo inválido. Recarregue e "
                "confira os dados."
            )
        },
        status_code=409,
    )


@app.get("/health")
def health():
    with transaction() as c:
        one(c, "SELECT 1 AS ok")
    return {
        "status": "ok",
        "service": "erp-docflow-v48",
        "product_runtime": True,
        "version": os.environ.get("DOCFLOW_V48_COMMIT", "development"),
    }


@app.get("/version.json")
def version():
    return {
        "artifact": "erp-docflow-v48-application",
        "product_runtime": True,
        "commit": os.environ.get("DOCFLOW_V48_COMMIT", "development"),
    }


class Login(schemas.Command):
    token: str = Field(min_length=20, max_length=128)


def session_cookie(response, request, session):
    response.set_cookie(
        "docflow_v48_session",
        session,
        max_age=43200,
        httponly=True,
        samesite="strict",
        secure=request.url.scheme == "https",
        path="/",
    )


@app.post("/api/v48/auth/login")
def sign_in(p: Login, request: Request, response: Response):
    session_cookie(response, request, login(p.token))
    return {"ok": True}


class PasswordLogin(schemas.Command):
    username: str = Field(min_length=1, max_length=128)
    password: SecretStr


class PasswordChange(schemas.Command):
    current_password: SecretStr
    new_password: SecretStr


def password_transport(request):
    if request.url.scheme != "https" and request.url.hostname not in {
        "localhost",
        "127.0.0.1",
        "::1",
        "testserver",
    }:
        raise HTTPException(403, "Use o endereço HTTPS para entrar.")


@app.post("/api/v48/auth/password")
def password_sign_in(p: PasswordLogin, request: Request, response: Response):
    password_transport(request)
    session = passwords.password_login(
        p.username,
        p.password.get_secret_value(),
        request.client.host if request.client else "unknown",
    )
    session_cookie(response, request, session)
    return {"ok": True}


@app.post("/api/v48/auth/password/change")
def password_change(
    p: PasswordChange,
    request: Request,
    response: Response,
    actor=Depends(current_actor),
):
    password_transport(request)
    session = passwords.change_password(
        actor,
        p.current_password.get_secret_value(),
        p.new_password.get_secret_value(),
        request.client.host if request.client else "unknown",
    )
    session_cookie(response, request, session)
    return {"ok": True}


@app.post("/api/v48/auth/logout")
def sign_out(request: Request, response: Response, actor=Depends(current_actor)):
    with transaction() as c:
        execute(
            c,
            "DELETE FROM v48_sessions WHERE digest=:digest",
            digest=token_hash(request.cookies["docflow_v48_session"]),
        )
    response.delete_cookie("docflow_v48_session", path="/")
    return {"ok": True}


@app.get("/api/v48/me")
def me(actor=Depends(current_actor)):
    with transaction() as c:
        companies = rows(
            c,
            (
                "SELECT c.*,m.role FROM v48_companies c JOIN "
                "v48_memberships m ON m.company_id=c.id WHERE "
                "m.user_id=:user AND m.tenant_id=:tenant ORDER BY c.name"
            ),
            user=actor["id"],
            tenant=actor["tenant_id"],
        )
    return {
        "id": actor["id"],
        "name": actor["name"],
        "username": actor["username"],
        "password_change_required": actor["password_change_required"],
        "csrf": actor["csrf"],
        "companies": companies,
    }


@app.post("/api/v48/companies")
def company_create(
    p: schemas.CompanyInput,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    with transaction() as c:
        scope(c, actor, company_id, admin=True)

        def action():
            party = one(
                c,
                (
                    "SELECT id FROM v48_parties WHERE tenant_id=:tenant AND "
                    "identifier=:identifier AND identifier IS NOT NULL"
                ),
                tenant=actor["tenant_id"],
                identifier=p.identifier or None,
            )
            party_id = party["id"] if party else uid()
            if not party:
                execute(
                    c,
                    (
                        "INSERT INTO v48_parties(id,tenant_id,name,kind,identifier)"
                        " VALUES(:id,:tenant,:name,'organization',:identifier)"
                    ),
                    id=party_id,
                    tenant=actor["tenant_id"],
                    name=p.name,
                    identifier=p.identifier or None,
                )
            identifier = uid()
            execute(
                c,
                (
                    "INSERT INTO v48_companies(id,tenant_id,party_id,name) "
                    "VALUES(:id,:tenant,:party,:name)"
                ),
                id=identifier,
                tenant=actor["tenant_id"],
                party=party_id,
                name=p.name,
            )
            execute(
                c,
                (
                    "INSERT INTO v48_memberships(tenant_id,user_id,company_id,r"
                    "ole) VALUES(:tenant,:user,:company,'admin')"
                ),
                tenant=actor["tenant_id"],
                user=actor["id"],
                company=identifier,
            )
            audit(
                c, actor, identifier, "CompanyRegistered", identifier, {"name": p.name}
            )
            return {"id": identifier}

        return command(
            c,
            actor,
            company_id,
            key,
            "create_company",
            p.model_dump(mode="json"),
            action,
        )


@app.get("/api/v48/state")
def state(company_id: UUID, actor=Depends(current_actor)):
    with transaction() as c:
        role = scope(c, actor, company_id)
        result = {"role": role, "documents": documents.list_documents(c, company_id)}
        result["parties"] = rows(
            c,
            "SELECT * FROM v48_parties WHERE tenant_id=:tenant ORDER BY name",
            tenant=actor["tenant_id"],
        )
        for name in (
            "assets",
            "contracts",
            "categories",
            "accounts",
            "forecasts",
            "tasks",
            "obligations",
            "settlements",
            "movement_classifications",
            "movement_classification_lines",
            "classification_documents",
            "allocations",
            "matches",
            "links",
            "transfers",
            "closings",
        ):
            result[name] = rows(
                c,
                f"SELECT * FROM v48_{name} WHERE company_id=:company",
                company=company_id,
            )
        charges = rows(
            c,
            (
                "SELECT ch.*,o.title,o.direction,o.competence,o.source_docu"
                "ment_id,o.party_id\n            FROM v48_charges ch JOIN "
                "v48_obligations o ON o.id=ch.obligation_id WHERE "
                "ch.company_id=:company ORDER BY ch.due_on,ch.sequence"
            ),
            company=company_id,
        )
        for charge in charges:
            charge["balance_minor"] = business.charge_balance(
                c, company_id, charge["id"]
            )
        result["charges"] = charges
        result["splits"] = rows(
            c,
            "SELECT * FROM v48_charge_splits WHERE company_id=:company",
            company=company_id,
        )
        movements = rows(
            c,
            (
                "SELECT * FROM v48_movements WHERE company_id=:company "
                "ORDER BY happened_on DESC,row_number DESC"
            ),
            company=company_id,
        )
        for movement in movements:
            movement["available_minor"] = business.movement_available(
                c, company_id, movement["id"]
            )
        result["movements"] = movements
        result["imports"] = rows(
            c,
            (
                "SELECT id,filename,status,created_at,jsonb_array_length(ro"
                "ws) AS row_count,jsonb_array_length(errors) AS "
                "error_count FROM v48_imports WHERE company_id=:company "
                "ORDER BY created_at DESC"
            ),
            company=company_id,
        )
        result["jobs"] = rows(
            c,
            (
                "SELECT id,document_id,provider,page,state,attempts,metrics"
                ",error_code,created_at,started_at,finished_at,cancel_reque"
                "sted FROM v48_jobs WHERE company_id=:company ORDER BY "
                "created_at DESC LIMIT 200"
            ),
            company=company_id,
        )
        result["audit"] = rows(
            c,
            (
                "SELECT a.*,u.name AS actor_name FROM v48_audit a JOIN "
                "v48_users u ON u.id=a.actor_id WHERE "
                "a.company_id=:company ORDER BY a.created_at DESC LIMIT 100"
            ),
            company=company_id,
        )
        result["capabilities"] = {
            "native": True,
            "ocr": bool(os.environ.get("DOCFLOW_V48_TESSERACT")),
            "vlm2b": bool(os.environ.get("DOCFLOW_V48_MODEL_2B")),
            "vlm4b": bool(os.environ.get("DOCFLOW_V48_MODEL_4B")),
            "external_provider": False,
        }
        return result


@app.post("/api/v48/movements/{identifier}/classification")
def classify_movement(
    identifier: UUID,
    payload: schemas.MovementClassificationInput,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    from .classification import classify

    p = payload.model_dump(mode="json")
    with transaction() as c:
        return command(
            c,
            actor,
            company_id,
            key,
            "movement:classify",
            {"id": str(identifier), **p},
            lambda: classify(c, actor, company_id, identifier, p),
        )


REGISTER_MODELS = {
    "parties": schemas.PartyInput,
    "assets": schemas.AssetInput,
    "contracts": schemas.ContractInput,
    "categories": schemas.CategoryInput,
    "accounts": schemas.AccountInput,
    "forecasts": schemas.ForecastInput,
    "tasks": schemas.TaskInput,
}


@app.post("/api/v48/register/{kind}")
def register(
    kind: str,
    payload: dict,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    from pydantic import ValidationError

    model = REGISTER_MODELS.get(kind)
    if not model:
        raise HTTPException(404, "Cadastro desconhecido.")
    try:
        p = model.model_validate(payload).model_dump(mode="json")
    except ValidationError as e:
        raise HTTPException(
            422, e.errors(include_context=False, include_input=False)
        ) from None
    with transaction() as c:
        return command(
            c,
            actor,
            company_id,
            key,
            "register:" + kind,
            p,
            lambda: business.register(c, actor, company_id, kind, p),
        )


@app.post("/api/v48/documents")
async def upload(
    company_id: UUID,
    file: UploadFile = File(...),
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    data = await file.read(storage.MAX_BYTES + 1)
    await file.close()
    # The synchronous saga runs in a thread so uploads do not block the event loop.
    from starlette.concurrency import run_in_threadpool

    return await run_in_threadpool(
        documents.intake,
        actor,
        company_id,
        key,
        file.filename or "documento.pdf",
        file.content_type,
        data,
    )


@app.get("/api/v48/documents/{identifier}")
def document_detail(identifier: UUID, company_id: UUID, actor=Depends(current_actor)):
    with transaction() as c:
        scope(c, actor, company_id)
        return documents.detail(c, company_id, identifier)


@app.get("/api/v48/documents/{identifier}/original")
def download(
    identifier: UUID,
    company_id: UUID,
    download: bool = False,
    actor=Depends(current_actor),
):
    with transaction() as c:
        scope(c, actor, company_id)
        data, file = documents.original(c, company_id, identifier)
    return Response(
        data,
        media_type=file["intake_detected_mime"],
        headers={
            "Content-Disposition": ("attachment" if download else "inline")
            + "; filename*=UTF-8''"
            + quote(file["original_filename_nfc"]),
            "X-Content-SHA256": file["sha256"],
        },
    )


@app.post("/api/v48/documents/{identifier}/review")
def review(
    identifier: UUID,
    p: schemas.ReviewInput,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    data = p.model_dump(mode="json")
    with transaction() as c:
        return command(
            c,
            actor,
            company_id,
            key,
            "review:" + str(identifier),
            data,
            lambda: documents.review(c, actor, company_id, identifier, data),
        )


@app.post("/api/v48/documents/{identifier}/process")
def process(
    identifier: UUID,
    p: schemas.JobInput,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    if p.provider != "native" and not os.environ.get(
        {
            "ocr": "DOCFLOW_V48_TESSERACT",
            "vlm2b": "DOCFLOW_V48_MODEL_2B",
            "vlm4b": "DOCFLOW_V48_MODEL_4B",
        }[p.provider]
    ):
        raise HTTPException(409, "Provider local não configurado neste ambiente.")
    with transaction() as c:
        return command(
            c,
            actor,
            company_id,
            key,
            "process:" + str(identifier),
            p.model_dump(mode="json"),
            lambda: documents.request_job(
                c, actor, company_id, identifier, p.provider, key, p.page
            ),
        )


@app.post("/api/v48/jobs/{identifier}/cancel")
def cancel(
    identifier: UUID,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    with transaction() as c:

        def action():
            job = scoped_entity(c, "v48_jobs", company_id, identifier, lock=True)
            if job["state"] not in ("queued", "running"):
                raise HTTPException(409, "Processamento já encerrado.")
            execute(
                c,
                (
                    "UPDATE v48_jobs SET cancel_requested=true,state=CASE WHEN "
                    "state='queued' THEN 'cancelled' ELSE state END WHERE "
                    "company_id=:company AND id=:id"
                ),
                company=company_id,
                id=identifier,
            )
            audit(
                c, actor, company_id, "ProcessingCancellationRequested", identifier, {}
            )
            return {"id": str(identifier)}

        return command(
            c, actor, company_id, key, "cancel:" + str(identifier), {}, action
        )


@app.post("/api/v48/documents/{identifier}/links")
def link(
    identifier: UUID,
    p: schemas.LinkInput,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    data = p.model_dump(mode="json")
    with transaction() as c:

        def action():
            scoped_entity(c, "v48_documents", company_id, identifier)
            business.assert_party(c, actor, data.get("party_id"))
            for field, table in [
                ("asset_id", "v48_assets"),
                ("contract_id", "v48_contracts"),
                ("obligation_id", "v48_obligations"),
            ]:
                if data[field]:
                    scoped_entity(c, table, company_id, data[field])
            link_id = uid()
            execute(
                c,
                (
                    "INSERT INTO v48_links(id,company_id,document_id,party_id,a"
                    "sset_id,contract_id,obligation_id,evidence,note,actor_id)\n"
                    "                VALUES(:id,:company,:doc,:party_id,:asset_"
                    "id,:contract_id,:obligation_id,CAST(:evidence AS "
                    "jsonb),:note,:actor)"
                ),
                id=link_id,
                company=company_id,
                doc=identifier,
                actor=actor["id"],
                **{**data, "evidence": jdump(data["evidence"])},
            )
            audit(
                c,
                actor,
                company_id,
                "DocumentLinkConfirmed",
                identifier,
                {"link_id": link_id, **data},
            )
            return {"id": link_id}

        return command(
            c, actor, company_id, key, "link:" + str(identifier), data, action
        )


@app.post("/api/v48/obligations")
def obligation(
    p: schemas.ObligationInput,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    data = p.model_dump(mode="json")
    with transaction() as c:
        return command(
            c,
            actor,
            company_id,
            key,
            "recognize",
            data,
            lambda: business.recognize(c, actor, company_id, data),
        )


@app.post("/api/v48/settlements")
def settlement(
    p: schemas.SettlementInput,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    data = p.model_dump(mode="json")
    with transaction() as c:
        return command(
            c,
            actor,
            company_id,
            key,
            "settle",
            data,
            lambda: business.settle(c, actor, company_id, data),
        )


@app.post("/api/v48/settlements/{identifier}/reverse")
def reverse(
    identifier: UUID,
    p: schemas.ReversalInput,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    data = p.model_dump(mode="json")
    with transaction() as c:
        return command(
            c,
            actor,
            company_id,
            key,
            "reverse:" + str(identifier),
            data,
            lambda: business.reverse(c, actor, company_id, identifier, data),
        )


@app.post("/api/v48/charges/{identifier}/split")
def split(
    identifier: UUID,
    p: schemas.SplitInput,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    data = p.model_dump(mode="json")
    with transaction() as c:
        return command(
            c,
            actor,
            company_id,
            key,
            "split:" + str(identifier),
            data,
            lambda: business.split(c, actor, company_id, identifier, data),
        )


@app.post("/api/v48/transfers")
def transfer(
    p: schemas.TransferInput,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    data = p.model_dump(mode="json")
    with transaction() as c:
        return command(
            c,
            actor,
            company_id,
            key,
            "transfer",
            data,
            lambda: business.transfer(c, actor, company_id, data),
        )


@app.post("/api/v48/contracts/{identifier}/amend")
def amend(
    identifier: UUID,
    p: schemas.ContractAmendment,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    data = p.model_dump(mode="json")
    with transaction() as c:
        return command(
            c,
            actor,
            company_id,
            key,
            "amend:" + str(identifier),
            data,
            lambda: business.amend_contract(c, actor, company_id, identifier, data),
        )


@app.post("/api/v48/contracts/{identifier}/generate")
def recurrence(
    identifier: UUID,
    p: schemas.RecurrenceInput,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    with transaction() as c:
        return command(
            c,
            actor,
            company_id,
            key,
            "recurrence:" + str(identifier),
            p.model_dump(mode="json"),
            lambda: business.recurrence(c, actor, company_id, identifier, p.period),
        )


@app.post("/api/v48/forecasts/{identifier}/convert")
def convert(
    identifier: UUID,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    with transaction() as c:
        return command(
            c,
            actor,
            company_id,
            key,
            "convert:" + str(identifier),
            {},
            lambda: business.convert_forecast(c, actor, company_id, identifier),
        )


@app.post("/api/v48/tasks/{identifier}/status")
def task_status(
    identifier: UUID,
    p: schemas.TaskStatus,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    with transaction() as c:

        def action():
            task = scoped_entity(c, "v48_tasks", company_id, identifier, lock=True)
            if task["version"] != p.expected_version:
                raise HTTPException(409, "Tarefa alterada em outra sessão.")
            execute(
                c,
                (
                    "UPDATE v48_tasks SET status=:status,version=version+1 "
                    "WHERE company_id=:company AND id=:id"
                ),
                status=p.status,
                company=company_id,
                id=identifier,
            )
            audit(c, actor, company_id, "TaskStatusChanged", identifier, p.model_dump())
            return {"id": str(identifier)}

        return command(
            c, actor, company_id, key, "task:" + str(identifier), p.model_dump(), action
        )


@app.post("/api/v48/imports/preview")
async def preview_import(
    company_id: UUID,
    account_id: UUID,
    file: UploadFile = File(...),
    actor=Depends(current_actor),
):
    data = await file.read(storage.MAX_BYTES + 1)
    await file.close()
    from starlette.concurrency import run_in_threadpool

    def action():
        with transaction() as c:
            scope(c, actor, company_id, write=True)
            return banking.preview(
                c, actor, company_id, account_id, file.filename or "extrato.csv", data
            )

    return await run_in_threadpool(action)


@app.get("/api/v48/imports/{identifier}")
def import_detail(identifier: UUID, company_id: UUID, actor=Depends(current_actor)):
    with transaction() as c:
        scope(c, actor, company_id)
        return scoped_entity(c, "v48_imports", company_id, identifier)


class ImportConfirmation(schemas.Command):
    allow_exclusions: bool = False


@app.post("/api/v48/imports/{identifier}/confirm")
def confirm_import(
    identifier: UUID,
    p: ImportConfirmation,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    with transaction() as c:
        return command(
            c,
            actor,
            company_id,
            key,
            "import:" + str(identifier),
            p.model_dump(),
            lambda: banking.confirm(
                c, actor, company_id, identifier, p.allow_exclusions
            ),
        )


@app.get("/api/v48/reports")
def report(company_id: UUID, start: date, end: date, actor=Depends(current_actor)):
    with transaction() as c:
        scope(c, actor, company_id)
        return business.report(c, company_id, start, end)


@app.post("/api/v48/closings")
def close(
    p: schemas.CloseInput,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    with transaction() as c:
        scope(c, actor, company_id, admin=True)
        return command(
            c,
            actor,
            company_id,
            key,
            "close",
            p.model_dump(mode="json"),
            lambda: business.close_period(
                c, actor, company_id, p.model_dump(mode="json")
            ),
        )


@app.post("/api/v48/closings/{identifier}/reopen")
def reopen(
    identifier: UUID,
    p: schemas.ReversalInput,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    with transaction() as c:
        scope(c, actor, company_id, admin=True)

        def action():
            execute(
                c,
                "SELECT id FROM v48_companies WHERE id=:company FOR UPDATE",
                company=company_id,
            )
            closing = scoped_entity(
                c, "v48_closings", company_id, identifier, lock=True
            )
            if closing["state"] != "closed":
                raise HTTPException(409, "Período já reaberto.")
            execute(
                c,
                (
                    "UPDATE v48_closings SET "
                    "state='reopened',reopened_by=:actor,reopened_reason=:reaso"
                    "n,reopened_at=now() WHERE company_id=:company AND id=:id"
                ),
                actor=actor["id"],
                reason=p.reason,
                company=company_id,
                id=identifier,
            )
            audit(
                c,
                actor,
                company_id,
                "PeriodReopened",
                identifier,
                {"reason": p.reason, "original_digest": closing["digest"]},
            )
            return {"id": str(identifier)}

        return command(
            c,
            actor,
            company_id,
            key,
            "reopen:" + str(identifier),
            p.model_dump(mode="json"),
            action,
        )


@app.get("/api/v48/closings/{identifier}/package")
def package(identifier: UUID, company_id: UUID, actor=Depends(current_actor)):
    with transaction() as c:
        scope(c, actor, company_id)
        closing = scoped_entity(c, "v48_closings", company_id, identifier)
    snapshot = jdump(closing["snapshot"]).encode()
    if hashlib.sha256(snapshot).hexdigest() != closing["digest"]:
        raise HTTPException(409, "Snapshot não corresponde ao digest registrado.")
    output = io.StringIO()
    writer = csv.writer(output, delimiter=";")
    writer.writerow(["Data", "Base", "Descrição", "Centavos", "Fonte"])
    for fact in closing["snapshot"]["facts"]:
        desc = fact.get("description") or ""
        if desc.startswith(("=", "+", "-", "@")):
            desc = "'" + desc
        writer.writerow(
            [fact["happened_on"], fact["kind"], desc, fact["amount_minor"], fact["id"]]
        )
    files = {
        "snapshot.json": snapshot,
        "fatos.csv": output.getvalue().encode("utf-8-sig"),
    }
    manifest = {
        "closing_id": str(identifier),
        "period": str(closing["period"]),
        "snapshot_sha256": closing["digest"],
        "files": {
            name: hashlib.sha256(data).hexdigest() for name, data in files.items()
        },
        "delivery": "download_only",
        "scope": "conferência gerencial; sem partidas ou envio externo",
    }
    archive = io.BytesIO()
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as z:
        for name, data in files.items():
            z.writestr(name, data)
        z.writestr("manifest.json", jdump(manifest))
    return Response(
        archive.getvalue(),
        media_type="application/zip",
        headers={
            "Content-Disposition": (
                f'attachment; filename="docflow-{closing["period"]}.zip"'
            )
        },
    )


@app.post("/api/v48/documents/generate")
def generate(
    p: schemas.GeneratedInput,
    company_id: UUID,
    actor=Depends(current_actor),
    key: str = Header(alias="Idempotency-Key"),
):
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

    with transaction() as c:
        scope(c, actor, company_id, write=True)
        review = scoped_entity(c, "v48_reviews", company_id, p.review_id)
        if review["decision"] != "accepted":
            raise HTTPException(422, "A geração exige revisão aceita.")
    pdf = io.BytesIO()
    styles = getSampleStyleSheet()
    content = [
        Paragraph(escape(p.title), styles["Title"]),
        Spacer(1, 18),
        Paragraph("Conferência documental interna", styles["Heading2"]),
        Paragraph(
            (
                "Este documento não comprova pagamento. Os dados refletem "
                "a revisão identificada abaixo."
            ),
            styles["BodyText"],
        ),
        Spacer(1, 14),
    ]
    for label, value in review["fields"].items():
        if label != "evidence" and value is not None:
            content.extend(
                [
                    Paragraph(
                        escape(display_review_field(label, value)), styles["BodyText"]
                    ),
                    Spacer(1, 8),
                ]
            )
    content.extend(
        [
            Spacer(1, 18),
            Paragraph(
                escape(
                    f"Revisão: {p.review_id} | Fonte: {review['document_id']}"
                    " | Template: conferencia-v1"
                ),
                styles["BodyText"],
            ),
        ]
    )
    SimpleDocTemplate(pdf, pagesize=A4, invariant=1, title=p.title).build(content)
    return documents.intake(
        actor,
        company_id,
        key,
        p.title + ".pdf",
        "application/pdf",
        pdf.getvalue(),
        "generated",
        str(p.review_id),
    )


app.include_router(relations_router)

dist = Path(os.environ.get("DOCFLOW_V48_WEB_DIST", "/nonexistent"))
if (dist / "assets").exists():
    app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")


@app.get("/{path:path}")
def frontend(path: str):
    if path.startswith(("api/", "assets/")):
        raise HTTPException(404, "Rota não encontrada.")
    if not (dist / "index.html").is_file():
        raise HTTPException(503, "Build da aplicação indisponível.")
    return FileResponse(dist / "index.html")
