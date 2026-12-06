"""Domain-owned commands. Arithmetic, permission and concurrency stay local."""

import calendar
from datetime import date

from fastapi import HTTPException

from .db import audit, digest, execute, jdump, one, rows, uid
from .security import require_open_period, scoped_entity

MAX_MONEY = 9_000_000_000_000


def assert_party(c, actor, identifier):
    if identifier and not one(
        c,
        "SELECT id FROM v48_parties WHERE tenant_id=:tenant AND id=:id",
        tenant=actor["tenant_id"],
        id=identifier,
    ):
        raise HTTPException(422, "Pessoa não disponível neste contexto.")


def register(c, actor, company, kind, p):
    identifier = uid()
    if kind == "parties":
        execute(
            c,
            (
                "INSERT INTO v48_parties(id,tenant_id,name,kind,identifier,"
                "roles,aliases)\n            "
                "VALUES(:id,:tenant,:name,:kind,:identifier,CAST(:roles AS "
                "jsonb),CAST(:aliases AS jsonb))"
            ),
            id=identifier,
            tenant=actor["tenant_id"],
            **{**p, "roles": jdump(p["roles"]), "aliases": jdump(p["aliases"])},
        )
    elif kind == "assets":
        execute(
            c,
            (
                "INSERT INTO v48_assets(id,company_id,name,kind,identifier,"
                "address,notes) VALUES(:id,:company,:name,:kind,:identifier"
                ",:address,:notes)"
            ),
            id=identifier,
            company=company,
            **p,
        )
    elif kind == "contracts":
        assert_party(c, actor, p.get("party_id"))
        if p.get("asset_id"):
            scoped_entity(c, "v48_assets", company, p["asset_id"])
        execute(
            c,
            (
                "INSERT INTO v48_contracts(id,company_id,title,party_id,ass"
                "et_id,direction,amount_minor,starts_on,ends_on,due_day,not"
                "es)\n            VALUES(:id,:company,:title,:party_id,:asse"
                "t_id,:direction,:amount_minor,:starts_on,:ends_on,:due_day"
                ",:notes)"
            ),
            id=identifier,
            company=company,
            **p,
        )
        execute(
            c,
            (
                "INSERT INTO v48_contract_versions(id,company_id,contract_i"
                "d,version,snapshot,actor_id,reason)\n            "
                "VALUES(:id,:company,:contract,1,CAST(:snapshot AS "
                "jsonb),:actor,'Cadastro inicial')"
            ),
            id=uid(),
            company=company,
            contract=identifier,
            snapshot=jdump(p),
            actor=actor["id"],
        )
    elif kind == "categories":
        execute(
            c,
            (
                "INSERT INTO v48_categories(id,company_id,name,direction,co"
                "de,account_code,valid_from)\n            "
                "VALUES(:id,:company,:name,:direction,:code,:account_code,:"
                "valid_from)"
            ),
            id=identifier,
            company=company,
            **p,
        )
    elif kind == "accounts":
        execute(
            c,
            (
                "INSERT INTO v48_accounts(id,company_id,name,bank_code,open"
                "ing_balance_minor,opening_on)\n            "
                "VALUES(:id,:company,:name,:bank_code,:opening_balance_mino"
                "r,:opening_on)"
            ),
            id=identifier,
            company=company,
            **p,
        )
    elif kind == "forecasts":
        execute(
            c,
            (
                "INSERT INTO v48_forecasts(id,company_id,title,direction,am"
                "ount_minor,expected_on,notes)\n            "
                "VALUES(:id,:company,:title,:direction,:amount_minor,:expec"
                "ted_on,:notes)"
            ),
            id=identifier,
            company=company,
            **p,
        )
    elif kind == "tasks":
        for field, table in [
            ("document_id", "v48_documents"),
            ("contract_id", "v48_contracts"),
        ]:
            if p.get(field):
                scoped_entity(c, table, company, p[field])
        execute(
            c,
            (
                "INSERT INTO v48_tasks(id,company_id,title,due_on,document_"
                "id,contract_id,notes)\n            "
                "VALUES(:id,:company,:title,:due_on,:document_id,:contract_"
                "id,:notes)"
            ),
            id=identifier,
            company=company,
            **p,
        )
    else:
        raise HTTPException(404, "Cadastro desconhecido.")
    if kind == "categories":
        execute(
            c,
            "UPDATE v48_categories SET family=:family WHERE company_id=:c"
            "ompany AND id=:id",
            family=p.get("family", ""),
            company=company,
            id=identifier,
        )
    if kind == "tasks":
        for field, table in (
            ("asset_id", "v48_assets"),
            ("charge_id", "v48_charges"),
            ("forecast_id", "v48_forecasts"),
            ("account_id", "v48_accounts"),
        ):
            if p.get(field):
                scoped_entity(c, table, company, p[field])
                execute(
                    c,
                    f"UPDATE v48_tasks SET {field}=:value "
                    "WHERE company_id=:company AND id=:id",
                    value=p[field],
                    company=company,
                    id=identifier,
                )
    audit(c, actor, company, "Registered:" + kind, identifier, p)
    return {"id": identifier}


def amend_contract(c, actor, company, identifier, p):
    contract = scoped_entity(c, "v48_contracts", company, identifier, lock=True)
    if contract["version"] != p["expected_version"]:
        raise HTTPException(409, "Contrato alterado em outra sessão.")
    assert_party(c, actor, p.get("party_id"))
    if p.get("asset_id"):
        scoped_entity(c, "v48_assets", company, p["asset_id"])
    execute(
        c,
        (
            "UPDATE v48_contracts SET "
            "title=:title,party_id=:party_id,asset_id=:asset_id,\n      "
            "  direction=:direction,amount_minor=:amount_minor,starts_o"
            "n=:starts_on,ends_on=:ends_on,\n        "
            "due_day=:due_day,notes=:notes,version=version+1 WHERE "
            "id=:id AND company_id=:company"
        ),
        id=identifier,
        company=company,
        **p,
    )
    execute(
        c,
        (
            "INSERT INTO v48_contract_versions(id,company_id,contract_i"
            "d,version,snapshot,actor_id,reason)\n        "
            "VALUES(:id,:company,:contract,:version,CAST(:snapshot AS "
            "jsonb),:actor,:reason)"
        ),
        id=uid(),
        company=company,
        contract=identifier,
        version=contract["version"] + 1,
        snapshot=jdump(p),
        actor=actor["id"],
        reason=p["reason"],
    )
    audit(
        c,
        actor,
        company,
        "ContractAmended",
        identifier,
        {"before": contract, "after": p},
    )
    return {"id": str(identifier), "version": contract["version"] + 1}


def recognize(c, actor, company, p, origin="manual", origin_key=None, forecast_id=None):
    require_open_period(c, company, p["competence"])
    total = sum(x["amount_minor"] for x in p["charges"])
    if not 0 < total <= MAX_MONEY:
        raise HTTPException(422, "Principal fora do limite monetário.")
    assert_party(c, actor, p.get("party_id"))
    for field, table in [("asset_id", "v48_assets"), ("contract_id", "v48_contracts")]:
        if p.get(field):
            scoped_entity(c, table, company, p[field])
    if p.get("source_document_id"):
        doc = scoped_entity(c, "v48_documents", company, p["source_document_id"])
        if not p.get("source_review_id"):
            raise HTTPException(
                422, "Reconhecimento documental exige uma revisão aceita."
            )
        reviewed = scoped_entity(c, "v48_reviews", company, p["source_review_id"])
        if reviewed["decision"] != "accepted" or str(reviewed["document_id"]) != str(
            doc["id"]
        ):
            raise HTTPException(422, "Revisão incompatível com a fonte.")
        origin = "document"
        origin_key = origin_key or str(doc["version_id"])
    elif p.get("source_review_id"):
        raise HTTPException(422, "Revisão exige documento de origem.")
    origin_key = origin_key or uid()
    old = one(
        c,
        (
            "SELECT id FROM v48_obligations WHERE company_id=:company "
            "AND origin_kind=:kind AND origin_key=:key"
        ),
        company=company,
        kind=origin,
        key=origin_key,
    )
    if old:
        return {"id": str(old["id"]), "replayed": True}
    identifier = uid()
    execute(
        c,
        (
            "INSERT INTO v48_obligations(id,company_id,title,direction,"
            "amount_minor,competence,party_id,asset_id,contract_id,\n   "
            "     source_document_id,source_review_id,forecast_id,origi"
            "n_kind,origin_key)\n        "
            "VALUES(:id,:company,:title,:direction,:amount,:competence,"
            ":party_id,:asset_id,:contract_id,:source_document_id,:sour"
            "ce_review_id,:forecast,:origin,:key)"
        ),
        id=identifier,
        company=company,
        amount=total,
        forecast=forecast_id,
        origin=origin,
        key=origin_key,
        **{
            k: p.get(k)
            for k in (
                "title",
                "direction",
                "competence",
                "party_id",
                "asset_id",
                "contract_id",
                "source_document_id",
                "source_review_id",
            )
        },
    )
    charge_ids = []
    for sequence, charge in enumerate(p["charges"], 1):
        charge_id = uid()
        execute(
            c,
            (
                "INSERT INTO v48_charges(id,company_id,obligation_id,sequen"
                "ce,amount_minor,due_on) "
                "VALUES(:id,:company,:obligation,:sequence,:amount_minor,:d"
                "ue_on)"
            ),
            id=charge_id,
            company=company,
            obligation=identifier,
            sequence=sequence,
            **charge,
        )
        charge_ids.append(charge_id)
    execute(
        c,
        (
            "INSERT INTO v48_facts(id,company_id,kind,amount_minor,happ"
            "ened_on,obligation_id)\n        "
            "VALUES(:id,:company,'recognition',:amount,:day,:obligation"
            ")"
        ),
        id=uid(),
        company=company,
        amount=total * (1 if p["direction"] == "receivable" else -1),
        day=p["competence"],
        obligation=identifier,
    )
    audit(
        c,
        actor,
        company,
        "ObligationRecognized",
        identifier,
        {"origin": origin, "principal_minor": total, "charges": charge_ids},
    )
    return {"id": identifier, "charges": charge_ids, "replayed": False}


def recurrence(c, actor, company, contract_id, period):
    contract = scoped_entity(c, "v48_contracts", company, contract_id, lock=True)
    period = date.fromisoformat(str(period)).replace(day=1)
    last = calendar.monthrange(period.year, period.month)[1]
    due = period.replace(day=min(contract["due_day"], last))
    if (
        not contract["active"]
        or due < contract["starts_on"]
        or (contract["ends_on"] and due > contract["ends_on"])
    ):
        raise HTTPException(422, "Período fora da vigência do contrato.")
    p = {k: contract.get(k) for k in ("party_id", "asset_id", "direction")}
    p.update(
        title=f"{contract['title']} · {period:%m/%Y}",
        competence=period,
        contract_id=contract_id,
        charges=[{"amount_minor": contract["amount_minor"], "due_on": due}],
    )
    result = recognize(
        c, actor, company, p, "contract", f"{contract_id}:{period.isoformat()}"
    )
    audit(
        c,
        actor,
        company,
        "ContractOccurrenceRequested",
        contract_id,
        {
            "period": period,
            "contract_version": contract["version"],
            "obligation": result["id"],
        },
    )
    return result


def convert_forecast(c, actor, company, identifier):
    forecast = scoped_entity(c, "v48_forecasts", company, identifier, lock=True)
    if forecast["converted_obligation_id"]:
        return {"id": str(forecast["converted_obligation_id"]), "replayed": True}
    p = {k: forecast[k] for k in ("title", "direction")}
    p.update(
        competence=forecast["expected_on"],
        charges=[
            {
                "amount_minor": forecast["amount_minor"],
                "due_on": forecast["expected_on"],
            }
        ],
    )
    result = recognize(c, actor, company, p, "forecast", str(identifier), identifier)
    execute(
        c,
        (
            "UPDATE v48_forecasts SET "
            "converted_obligation_id=:obligation,version=version+1 "
            "WHERE company_id=:company AND id=:id"
        ),
        obligation=result["id"],
        company=company,
        id=identifier,
    )
    return result


def charge_balance(c, company, identifier, cutoff=None):
    row = one(
        c,
        (
            "SELECT ch.amount_minor - coalesce((SELECT "
            "sum(a.amount_minor)\n        FROM v48_allocations a JOIN "
            "v48_settlements s ON s.id=a.settlement_id\n        WHERE "
            "a.charge_id=ch.id AND (CAST(:cutoff AS date) IS NULL OR "
            "s.happened_on<=CAST(:cutoff AS date))\n        AND NOT "
            "EXISTS(SELECT 1 FROM v48_settlements r WHERE "
            "r.reversal_of=s.id\n            AND (CAST(:cutoff AS date) "
            "IS NULL OR r.happened_on<=CAST(:cutoff AS date)))),0) AS "
            "balance\n        FROM v48_charges ch WHERE "
            "ch.company_id=:company AND ch.id=:id"
        ),
        company=company,
        id=identifier,
        cutoff=cutoff,
    )
    if not row:
        raise HTTPException(404, "Parcela não encontrada.")
    return int(row["balance"])


def movement_available(c, company, identifier):
    row = one(
        c,
        (
            "SELECT abs(m.amount_minor)-coalesce((SELECT "
            "sum(x.amount_minor) FROM v48_matches x\n        JOIN "
            "v48_settlements s ON s.id=x.settlement_id WHERE "
            "x.movement_id=m.id\n        AND NOT EXISTS(SELECT 1 FROM "
            "v48_settlements r WHERE r.reversal_of=s.id)),0) AS "
            "available\n        FROM v48_movements m WHERE "
            "m.company_id=:company AND m.id=:id"
        ),
        company=company,
        id=identifier,
    )
    return int(row["available"])


def settle(c, actor, company, p):
    require_open_period(c, company, p["happened_on"])
    identifiers = [str(a["charge_id"]) for a in p["allocations"]]
    if len(set(identifiers)) != len(identifiers):
        raise HTTPException(422, "Não repita uma parcela no mesmo agrupamento.")
    total = sum(a["amount_minor"] for a in p["allocations"])
    if not 0 < total <= MAX_MONEY:
        raise HTTPException(422, "Valor fora do limite monetário.")
    for item in sorted(p["allocations"], key=lambda x: str(x["charge_id"])):
        charge = scoped_entity(c, "v48_charges", company, item["charge_id"], lock=True)
        obligation = scoped_entity(
            c, "v48_obligations", company, charge["obligation_id"]
        )
        if obligation["direction"] != p["direction"]:
            raise HTTPException(
                422, "Pagamento/recebimento incompatível com a obrigação."
            )
        if item["amount_minor"] > charge_balance(c, company, charge["id"]):
            raise HTTPException(
                409, "Valor excede o saldo atual da parcela. Recarregue os dados."
            )
    movement_ids = sorted(set(str(x) for x in p["movement_ids"]))
    if (p["method"] == "bank") != bool(movement_ids):
        raise HTTPException(
            422,
            "Liquidação bancária exige movimento; caixa/compensação não usam extrato.",
        )
    bank = []
    for movement_id in movement_ids:
        movement = scoped_entity(c, "v48_movements", company, movement_id, lock=True)
        if one(
            c,
            (
                "SELECT id FROM v48_transfers WHERE company_id=:company "
                "AND (debit_id=:id OR credit_id=:id)"
            ),
            company=company,
            id=movement_id,
        ):
            raise HTTPException(409, "Movimento pertence a uma transferência interna.")
        if (movement["amount_minor"] > 0) != (p["direction"] == "receivable"):
            raise HTTPException(422, "Sentido do extrato incompatível.")
        bank.append((movement_id, movement_available(c, company, movement_id)))
    if bank and sum(v for _, v in bank) < total:
        raise HTTPException(409, "O grupo excede o valor bancário ainda disponível.")
    identifier = uid()
    execute(
        c,
        (
            "INSERT INTO v48_settlements(id,company_id,direction,amount"
            "_minor,happened_on,method,note,created_by)\n        "
            "VALUES(:id,:company,:direction,:amount,:happened_on,:metho"
            "d,:note,:actor)"
        ),
        id=identifier,
        company=company,
        amount=total,
        actor=actor["id"],
        **{k: p[k] for k in ("direction", "happened_on", "method", "note")},
    )
    for item in p["allocations"]:
        execute(
            c,
            (
                "INSERT INTO v48_allocations(id,company_id,settlement_id,ch"
                "arge_id,amount_minor) "
                "VALUES(:id,:company,:settlement,:charge_id,:amount_minor)"
            ),
            id=uid(),
            company=company,
            settlement=identifier,
            **item,
        )
    remaining = total
    for movement_id, available in bank:
        used = min(remaining, available)
        if used:
            execute(
                c,
                (
                    "INSERT INTO v48_matches(id,company_id,movement_id,settleme"
                    "nt_id,amount_minor) VALUES(:id,:company,:movement,:settlem"
                    "ent,:amount)"
                ),
                id=uid(),
                company=company,
                movement=movement_id,
                settlement=identifier,
                amount=used,
            )
            remaining -= used
    if p["method"] == "cash":
        execute(
            c,
            (
                "INSERT INTO v48_facts(id,company_id,kind,amount_minor,happ"
                "ened_on,settlement_id)\n            "
                "VALUES(:id,:company,'cash',:amount,:day,:settlement)"
            ),
            id=uid(),
            company=company,
            amount=total * (1 if p["direction"] == "receivable" else -1),
            day=p["happened_on"],
            settlement=identifier,
        )
    audit(c, actor, company, "SettlementAllocated", identifier, p)
    return {"id": identifier, "amount_minor": total}


def reverse(c, actor, company, identifier, p):
    require_open_period(c, company, p["happened_on"])
    original = scoped_entity(c, "v48_settlements", company, identifier, lock=True)
    if original["method"] == "reversal" or one(
        c, "SELECT id FROM v48_settlements WHERE reversal_of=:id", id=identifier
    ):
        raise HTTPException(409, "Liquidação já revertida ou não reversível.")
    if date.fromisoformat(str(p["happened_on"])) < original["happened_on"]:
        raise HTTPException(422, "Reversão não pode anteceder a liquidação.")
    reversal = uid()
    execute(
        c,
        (
            "INSERT INTO v48_settlements(id,company_id,direction,amount"
            "_minor,happened_on,method,note,reversal_of,created_by)\n   "
            "     VALUES(:id,:company,:direction,:amount,:day,'reversal"
            "',:note,:original,:actor)"
        ),
        id=reversal,
        company=company,
        direction=original["direction"],
        amount=original["amount_minor"],
        day=p["happened_on"],
        note=p["reason"],
        original=identifier,
        actor=actor["id"],
    )
    if original["method"] == "cash":
        execute(
            c,
            (
                "INSERT INTO v48_facts(id,company_id,kind,amount_minor,happ"
                "ened_on,settlement_id)\n            "
                "VALUES(:id,:company,'cash',:amount,:day,:settlement)"
            ),
            id=uid(),
            company=company,
            amount=original["amount_minor"]
            * (-1 if original["direction"] == "receivable" else 1),
            day=p["happened_on"],
            settlement=reversal,
        )
    audit(
        c,
        actor,
        company,
        "SettlementReversed",
        identifier,
        {"reversal_id": reversal, **p},
    )
    return {"id": reversal, "original_id": str(identifier)}


def split(c, actor, company, identifier, p):
    charge = scoped_entity(c, "v48_charges", company, identifier)
    obligation = scoped_entity(c, "v48_obligations", company, charge["obligation_id"])
    require_open_period(c, company, obligation["competence"])
    charge = scoped_entity(c, "v48_charges", company, identifier, lock=True)
    if charge["version"] != p["expected_version"]:
        raise HTTPException(409, "Parcela alterada em outra sessão.")
    if sum(x["amount_minor"] for x in p["items"]) != charge["amount_minor"]:
        raise HTTPException(
            422, "A soma do rateio deve ser exatamente igual ao principal da parcela."
        )
    if len({str(x["category_id"]) for x in p["items"]}) != len(p["items"]):
        raise HTTPException(422, "Categoria repetida no rateio.")
    for item in p["items"]:
        category = scoped_entity(c, "v48_categories", company, item["category_id"])
        if (
            category["direction"] not in ("both", obligation["direction"])
            or category["valid_from"] > obligation["competence"]
        ):
            raise HTTPException(
                422, "Classificação incompatível com sentido ou competência."
            )
    before = rows(
        c,
        "SELECT * FROM v48_charge_splits WHERE company_id=:company AND charge_id=:id",
        company=company,
        id=identifier,
    )
    execute(
        c,
        "DELETE FROM v48_charge_splits WHERE company_id=:company AND charge_id=:id",
        company=company,
        id=identifier,
    )
    for item in p["items"]:
        execute(
            c,
            (
                "INSERT INTO v48_charge_splits(id,company_id,charge_id,cate"
                "gory_id,amount_minor) "
                "VALUES(:id,:company,:charge,:category_id,:amount_minor)"
            ),
            id=uid(),
            company=company,
            charge=identifier,
            **item,
        )
    execute(
        c,
        "UPDATE v48_charges SET version=version+1 WHERE company_id=:company AND id=:id",
        company=company,
        id=identifier,
    )
    audit(
        c,
        actor,
        company,
        "ChargeClassified",
        identifier,
        {"before": before, "after": p["items"]},
    )
    return {"id": str(identifier), "version": charge["version"] + 1}


def transfer(c, actor, company, p):
    debit = scoped_entity(c, "v48_movements", company, p["debit_id"])
    credit = scoped_entity(c, "v48_movements", company, p["credit_id"])
    require_open_period(c, company, debit["happened_on"])
    require_open_period(c, company, credit["happened_on"])
    if (
        debit["amount_minor"] >= 0
        or credit["amount_minor"] <= 0
        or debit["amount_minor"] + credit["amount_minor"] != 0
        or debit["account_id"] == credit["account_id"]
    ):
        raise HTTPException(
            422, "Transferência exige duas contas e valores opostos iguais."
        )
    for item in (debit, credit):
        if movement_available(c, company, item["id"]) != abs(
            item["amount_minor"]
        ) or one(
            c,
            "SELECT id FROM v48_transfers WHERE debit_id=:id OR credit_id=:id",
            id=item["id"],
        ):
            raise HTTPException(409, "Movimento já conciliado ou transferido.")
    identifier = uid()
    execute(
        c,
        (
            "INSERT INTO v48_transfers(id,company_id,debit_id,credit_id"
            ",note,created_by) VALUES(:id,:company,:debit_id,:credit_id"
            ",:note,:actor)"
        ),
        id=identifier,
        company=company,
        actor=actor["id"],
        **p,
    )
    audit(c, actor, company, "TransferConfirmed", identifier, p)
    return {"id": identifier}


def report(c, company, start, end):
    if str(start) > str(end):
        raise HTTPException(422, "Período inválido.")
    facts = rows(
        c,
        (
            "SELECT f.*,coalesce(o.title,m.description,s.note) AS "
            "description,\n        o.direction, o.source_document_id,\n  "
            "      EXISTS(SELECT 1 FROM v48_transfers t WHERE "
            "t.debit_id=f.movement_id OR t.credit_id=f.movement_id) AS "
            "is_transfer\n        FROM v48_facts f LEFT JOIN "
            "v48_obligations o ON o.id=f.obligation_id\n        LEFT "
            "JOIN v48_movements m ON m.id=f.movement_id LEFT JOIN "
            "v48_settlements s ON s.id=f.settlement_id\n        WHERE "
            "f.company_id=:company AND f.happened_on BETWEEN :start "
            "AND :end ORDER BY f.happened_on,f.id"
        ),
        company=company,
        start=start,
        end=end,
    )
    totals = {}
    for kind in ("cash", "recognition"):
        eligible = [r for r in facts if r["kind"] == kind and not r["is_transfer"]]
        totals[kind] = {
            "inflow_minor": sum(
                r["amount_minor"] for r in eligible if r["amount_minor"] > 0
            ),
            "outflow_minor": -sum(
                r["amount_minor"] for r in eligible if r["amount_minor"] < 0
            ),
        }
        totals[kind]["net_minor"] = (
            totals[kind]["inflow_minor"] - totals[kind]["outflow_minor"]
        )
    accounts = rows(
        c,
        "SELECT * FROM v48_accounts WHERE company_id=:company ORDER BY name",
        company=company,
    )
    for account in accounts:
        last = one(
            c,
            (
                "SELECT balance_minor,happened_on FROM v48_movements WHERE "
                "account_id=:id\n            AND balance_minor IS NOT NULL "
                "AND happened_on<=:end ORDER BY happened_on "
                "DESC,row_number DESC,id DESC LIMIT 1"
            ),
            id=account["id"],
            end=end,
        )
        account["reported_balance_minor"] = (
            last["balance_minor"] if last else account["opening_balance_minor"]
        )
        account["balance_as_of"] = (
            last["happened_on"] if last else account["opening_on"]
        )
    return {
        "start": str(start),
        "end": str(end),
        "totals": totals,
        "facts": facts,
        "accounts": accounts,
        "basis": (
            "caixa observado e reconhecimento gerencial; não "
            "representa escrituração contábil"
        ),
    }


def close_period(c, actor, company, p):
    period = date.fromisoformat(str(p["period"])).replace(day=1)
    require_open_period(c, company, period)
    end = period.replace(day=calendar.monthrange(period.year, period.month)[1])
    movements = rows(
        c,
        (
            "SELECT id FROM v48_movements m WHERE company_id=:company "
            "AND happened_on BETWEEN :start AND :end\n        AND NOT "
            "EXISTS(SELECT 1 FROM v48_transfers t WHERE "
            "t.debit_id=m.id OR t.credit_id=m.id)"
        ),
        company=company,
        start=period,
        end=end,
    )
    pending = sum(movement_available(c, company, m["id"]) > 0 for m in movements)
    if pending:
        raise HTTPException(
            409,
            f"Existem {pending} movimentos com valor pendente "
            "de conciliação neste período.",
        )
    snapshot = report(c, company, period, end)
    snapshot["classifications"] = rows(
        c,
        (
            "SELECT s.*,ct.name,ct.account_code,ct.version AS "
            "mapping_version FROM v48_charge_splits s\n        JOIN "
            "v48_categories ct ON ct.id=s.category_id JOIN v48_charges "
            "ch ON ch.id=s.charge_id\n        JOIN v48_obligations o ON "
            "o.id=ch.obligation_id WHERE s.company_id=:company AND "
            "o.competence BETWEEN :start AND :end"
        ),
        company=company,
        start=period,
        end=end,
    )
    snapshot["checklist"] = {
        "unreconciled_movements": pending,
        "financial_authority": "explicit_user_commands",
    }
    identifier = uid()
    execute(
        c,
        """INSERT INTO v48_closings(id,company_id,period,snapshot,digest,note,actor_id)
        VALUES(:id,:company,:period,CAST(:snapshot AS jsonb),:digest,:note,:actor)""",
        id=identifier,
        company=company,
        period=period,
        snapshot=jdump(snapshot),
        digest=digest(snapshot),
        note=p["note"],
        actor=actor["id"],
    )
    audit(
        c,
        actor,
        company,
        "PeriodClosed",
        identifier,
        {"period": period, "digest": digest(snapshot)},
    )
    return {"id": identifier, "digest": digest(snapshot)}
