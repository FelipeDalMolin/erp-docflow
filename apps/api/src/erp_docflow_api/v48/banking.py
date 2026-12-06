"""Statement preview with original rows, integer money and explicit confirmation."""

import csv
import hashlib
import io
import re
import unicodedata
from collections import Counter
from datetime import datetime
from decimal import Decimal, InvalidOperation

from fastapi import HTTPException

from . import storage
from .db import audit, digest, execute, jdump, one, uid
from .security import require_open_period, scoped_entity


def money(value, *, decimal_dot=False):
    raw = str(value).strip().replace("\u00a0", "").replace(" ", "").replace("R$", "")
    sign = 1
    if raw.endswith(("D", "d")):
        sign = -1
        raw = raw[:-1]
    elif raw.endswith(("C", "c")):
        raw = raw[:-1]
    if raw.startswith("(") and raw.endswith(")"):
        sign = -1
        raw = raw[1:-1]
    if decimal_dot:
        pattern = r"[+-]?\d+(?:\.\d{1,2})?"
        normalized = raw
    else:
        pattern = r"[+-]?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?"
        normalized = raw.replace(".", "").replace(",", ".")
    if not re.fullmatch(pattern, raw):
        raise ValueError("Valor monetário inválido; use centavos com vírgula no CSV.")
    try:
        result = Decimal(normalized) * 100 * sign
        if result != result.to_integral_value() or abs(result) > 9_000_000_000_000:
            raise ValueError("Valor fora do limite.")
        return int(result)
    except InvalidOperation:
        raise ValueError("Valor monetário inválido.") from None


def iso_date(value):
    value = str(value).strip()
    for format in ("%d/%m/%Y", "%Y-%m-%d", "%d.%m.%Y"):
        try:
            return datetime.strptime(value, format).date().isoformat()
        except ValueError:
            pass
    raise ValueError("Data inválida.")


def clean_header(value):
    value = (
        unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode().lower()
    )
    return re.sub(r"[^a-z0-9]", "", value)


def parse_statement(data, filename):
    if not data or len(data) > storage.MAX_BYTES:
        raise ValueError("Arquivo vazio ou acima de 20 MiB.")
    try:
        text = data.decode("utf-8-sig")
        encoding = "utf-8"
    except UnicodeDecodeError:
        text = data.decode("cp1252")
        encoding = "cp1252"
    output, errors = [], []
    counts = Counter()
    if "<OFX" in text.upper():
        blocks = re.findall(r"<STMTTRN>(.*?)</STMTTRN>", text, re.I | re.S)
        if not blocks:
            raise ValueError("OFX sem transações STMTTRN reconhecíveis.")

        def tag(block, name):
            match = re.search(r"<" + name + r">([^<\r\n]+)", block, re.I)
            return match.group(1).strip() if match else ""

        for index, block in enumerate(blocks, 1):
            try:
                d = (
                    datetime.strptime(tag(block, "DTPOSTED")[:8], "%Y%m%d")
                    .date()
                    .isoformat()
                )
                value = money(tag(block, "TRNAMT"), decimal_dot=True)
                identifier = tag(block, "FITID")
                if not identifier:
                    raise ValueError("FITID ausente.")
                output.append(
                    {
                        "row_number": index,
                        "external_id": "ofx:" + identifier,
                        "happened_on": d,
                        "amount_minor": value,
                        "balance_minor": None,
                        "description": tag(block, "MEMO")
                        or tag(block, "NAME")
                        or "Movimento",
                        "raw": {"block": block[:20000]},
                        "identity_basis": "FITID",
                    }
                )
            except (ValueError, InvalidOperation) as e:
                errors.append({"row_number": index, "message": str(e)})
    else:
        lines = text.splitlines()
        delimiter = (
            ";"
            if sum(x.count(";") for x in lines[:30])
            >= sum(x.count(",") for x in lines[:30])
            else ","
        )
        parsed = list(csv.reader(io.StringIO(text), delimiter=delimiter))
        header_index = None
        for index, row in enumerate(parsed[:50]):
            keys = [clean_header(x) for x in row]
            if "data" in keys and any(
                x in keys for x in ("valor", "debito", "credito")
            ):
                header_index = index
                break
        if header_index is None:
            raise ValueError(
                "Cabeçalho esperado: Data;Descrição;Valor;Saldo;Id. "
                "Débito/Crédito também são aceitos."
            )
        keys = [clean_header(x) for x in parsed[header_index]]
        for index, row in enumerate(parsed[header_index + 1 :], header_index + 2):
            if not any(x.strip() for x in row):
                continue
            item = dict(zip(keys, row))
            try:
                desc = (
                    item.get("descricao")
                    or item.get("historico")
                    or item.get("lancamento")
                    or "Movimento"
                )
                if "saldo anterior" in desc.lower():
                    continue  # Statement opening is reference, not a cash movement.
                d = iso_date(item.get("data", ""))
                if item.get("valor", "").strip():
                    value = money(item["valor"])
                else:
                    debit = (
                        money(item["debito"]) if item.get("debito", "").strip() else 0
                    )
                    credit = (
                        money(item["credito"]) if item.get("credito", "").strip() else 0
                    )
                    if debit and credit:
                        raise ValueError("Linha contém débito e crédito simultâneos.")
                    value = abs(credit) - abs(debit)
                if value == 0:
                    raise ValueError("Movimento com valor zero requer conferência.")
                balance = (
                    money(item["saldo"]) if item.get("saldo", "").strip() else None
                )
                external = item.get("id") or item.get("fitid")
                identity = digest({"date": d, "value": value, "description": desc})
                counts[identity] += 1
                output.append(
                    {
                        "row_number": index,
                        "external_id": "csv:" + external
                        if external
                        else f"content:{identity}:{counts[identity]}",
                        "happened_on": d,
                        "amount_minor": value,
                        "balance_minor": balance,
                        "description": desc[:3000],
                        "raw": item,
                        "identity_basis": "external_id"
                        if external
                        else "content_and_occurrence",
                    }
                )
            except (ValueError, InvalidOperation) as e:
                errors.append({"row_number": index, "message": str(e), "raw": item})
    if len(output) > 10000 or len(errors) > 10000:
        raise ValueError("Lote excede 10.000 linhas; divida o arquivo.")
    if not output:
        raise ValueError("Nenhum movimento válido encontrado.")
    return {"rows": output, "errors": errors, "encoding": encoding}


def preview(c, actor, company, account_id, filename, data):
    scoped_entity(c, "v48_accounts", company, account_id)
    sha = hashlib.sha256(data).hexdigest()
    previous = one(
        c,
        (
            "SELECT * FROM v48_imports WHERE company_id=:company AND "
            "account_id=:account AND digest=:digest"
        ),
        company=company,
        account=account_id,
        digest=sha,
    )
    if previous:
        return previous
    try:
        parsed = parse_statement(data, filename)
    except ValueError as e:
        raise HTTPException(422, str(e)) from None
    seen = set()
    for item in parsed["rows"]:
        old = one(
            c,
            (
                "SELECT * FROM v48_movements WHERE company_id=:company AND "
                "account_id=:account AND external_id=:external"
            ),
            company=company,
            account=account_id,
            external=item["external_id"],
        )
        item["duplicate"] = old is not None or item["external_id"] in seen
        item["conflict"] = bool(
            old
            and (
                str(old["happened_on"]) != item["happened_on"]
                or old["amount_minor"] != item["amount_minor"]
                or old["description"] != item["description"]
            )
        )
        seen.add(item["external_id"])
    identifier = uid()
    key = "imports/v1/" + identifier
    storage.put_verified(key, data, "application/octet-stream")
    execute(
        c,
        (
            "INSERT INTO v48_imports(id,company_id,account_id,filename,"
            "digest,rows,errors)\n        "
            "VALUES(:id,:company,:account,:filename,:digest,CAST(:rows "
            "AS jsonb),CAST(:errors AS jsonb))"
        ),
        id=identifier,
        company=company,
        account=account_id,
        filename=filename,
        digest=sha,
        rows=jdump(parsed["rows"]),
        errors=jdump(parsed["errors"]),
    )
    audit(
        c,
        actor,
        company,
        "StatementPrepared",
        identifier,
        {
            "rows": len(parsed["rows"]),
            "errors": len(parsed["errors"]),
            "encoding": parsed["encoding"],
        },
    )
    return one(c, "SELECT * FROM v48_imports WHERE id=:id", id=identifier)


def confirm(c, actor, company, identifier, allow_exclusions=False):
    batch = scoped_entity(c, "v48_imports", company, identifier)
    # Same lock order as all financial commands: company, then aggregate.
    for day in sorted(set(x["happened_on"] for x in batch["rows"])):
        require_open_period(c, company, day)
    batch = scoped_entity(c, "v48_imports", company, identifier, lock=True)
    if batch["status"] == "confirmed":
        return {"id": str(identifier), "replayed": True}
    if batch["errors"] and not allow_exclusions:
        raise HTTPException(
            422, "Confirme explicitamente a exclusão das linhas inválidas."
        )
    created, duplicates = 0, 0
    for item in batch["rows"]:
        old = one(
            c,
            (
                "SELECT * FROM v48_movements WHERE account_id=:account AND "
                "external_id=:external"
            ),
            account=batch["account_id"],
            external=item["external_id"],
        )
        if old:
            if (
                str(old["happened_on"]) != item["happened_on"]
                or old["amount_minor"] != item["amount_minor"]
                or old["description"] != item["description"]
            ):
                raise HTTPException(
                    409,
                    (
                        "Identificador bancário repetido com dados diferentes; "
                        "lote não confirmado."
                    ),
                )
            duplicates += 1
            continue
        movement = uid()
        execute(
            c,
            (
                "INSERT INTO v48_movements(id,company_id,account_id,batch_i"
                "d,row_number,external_id,happened_on,amount_minor,balance_"
                "minor,description,raw)\n            "
                "VALUES(:id,:company,:account,:batch,:row_number,:external_"
                "id,:happened_on,:amount_minor,:balance_minor,:description,"
                "CAST(:raw AS jsonb))"
            ),
            id=movement,
            company=company,
            account=batch["account_id"],
            batch=identifier,
            **{
                k: item[k]
                for k in (
                    "row_number",
                    "external_id",
                    "happened_on",
                    "amount_minor",
                    "balance_minor",
                    "description",
                )
            },
            raw=jdump(item["raw"]),
        )
        execute(
            c,
            (
                "INSERT INTO v48_facts(id,company_id,kind,amount_minor,happ"
                "ened_on,movement_id)\n            "
                "VALUES(:id,:company,'cash',:amount,:day,:movement)"
            ),
            id=uid(),
            company=company,
            amount=item["amount_minor"],
            day=item["happened_on"],
            movement=movement,
        )
        created += 1
    execute(
        c,
        (
            "UPDATE v48_imports SET status='confirmed' WHERE "
            "company_id=:company AND id=:id"
        ),
        company=company,
        id=identifier,
    )
    audit(
        c,
        actor,
        company,
        "StatementImported",
        identifier,
        {"created": created, "duplicates": duplicates, "excluded": batch["errors"]},
    )
    return {
        "id": str(identifier),
        "created": created,
        "duplicates": duplicates,
        "replayed": False,
    }
