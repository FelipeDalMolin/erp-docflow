"""Reviewed movement composition never creates a financial settlement."""

from datetime import date

from fastapi import HTTPException

from .business import assert_party
from .db import audit, execute, one, rows, uid
from .security import require_open_period, scoped_entity


def classify(c, actor, company, movement_id, p):
    # Lock the immutable source too: two first revisions must not both succeed.
    movement = scoped_entity(c, "v48_movements", company, movement_id, lock=True)
    require_open_period(c, company, movement["happened_on"])
    prior = one(
        c,
        "SELECT * FROM v48_movement_classifications WHERE company_id="
        ":company AND movement_id=:movement FOR UPDATE",
        company=company,
        movement=movement_id,
    )
    version = prior["version"] if prior else 0
    if version != p["expected_version"]:
        raise HTTPException(
            409, "Classificação alterada em outra sessão. Atualize antes de salvar."
        )
    assert_party(c, actor, p.get("party_id"))
    total = sum(line["amount_minor"] for line in p["lines"])
    if total > abs(movement["amount_minor"]) or (
        p["status"] == "reviewed" and total != abs(movement["amount_minor"])
    ):
        raise HTTPException(
            422, "A composição revisada deve somar exatamente o valor do movimento."
        )
    for line in p["lines"]:
        if p["status"] == "reviewed" and not all(
            line.get(k) for k in ("category_id", "purpose", "competence")
        ):
            raise HTTPException(
                422,
                "Informe classificação, natureza e competência em cada item revisado.",
            )
        related = {}
        for field, table in (
            ("category_id", "v48_categories"),
            ("asset_id", "v48_assets"),
            ("contract_id", "v48_contracts"),
            ("charge_id", "v48_charges"),
        ):
            if line.get(field):
                entity = scoped_entity(c, table, company, line[field])
                related[field] = entity
                if field == "category_id" and (
                    entity["direction"]
                    not in (
                        "both",
                        "receivable" if movement["amount_minor"] > 0 else "payable",
                    )
                    or (
                        line.get("competence")
                        and entity["valid_from"]
                        > date.fromisoformat(line["competence"])
                    )
                ):
                    raise HTTPException(
                        422, "Classificação incompatível com o sentido ou competência."
                    )
        contract = related.get("contract_id")
        charge = related.get("charge_id")
        parent = (
            scoped_entity(c, "v48_obligations", company, charge["obligation_id"])
            if charge
            else None
        )
        for source, fields in (
            (contract, ("asset_id",)),
            (parent, ("asset_id", "contract_id")),
        ):
            for field in fields:
                if (
                    source
                    and source.get(field)
                    and line.get(field)
                    and str(source[field]) != str(line[field])
                ):
                    raise HTTPException(
                        422, "Ativo, contrato e parcela devem corresponder."
                    )
        if len(set(line["document_ids"])) != len(line["document_ids"]):
            raise HTTPException(422, "Documento repetido no mesmo item.")
        for document in line["document_ids"]:
            scoped_entity(c, "v48_documents", company, document)
    identifier = prior["id"] if prior else uid()
    before = rows(
        c,
        "SELECT * FROM v48_movement_classification_lines WHERE compan"
        "y_id=:company AND classification_id=:id",
        company=company,
        id=identifier,
    )
    if prior:
        execute(
            c,
            "DELETE FROM v48_classification_documents WHERE company_id=:c"
            "ompany AND line_id IN (SELECT id FROM v48_movement_classific"
            "ation_lines WHERE classification_id=:id)",
            company=company,
            id=identifier,
        )
        execute(
            c,
            "DELETE FROM v48_movement_classification_lines WHERE company_"
            "id=:company AND classification_id=:id",
            company=company,
            id=identifier,
        )
        execute(
            c,
            "UPDATE v48_movement_classifications SET party_id=:party,comp"
            "lement=:complement,status=:status,version=version+1,actor_id"
            "=:actor,updated_at=now() WHERE company_id=:company AND id=:i"
            "d",
            company=company,
            id=identifier,
            party=p["party_id"],
            complement=p["complement"],
            status=p["status"],
            actor=actor["id"],
        )
    else:
        execute(
            c,
            "INSERT INTO v48_movement_classifications(id,company_id,movem"
            "ent_id,party_id,complement,status,actor_id) VALUES(:id,:comp"
            "any,:movement,:party,:complement,:status,:actor)",
            id=identifier,
            company=company,
            movement=movement_id,
            party=p["party_id"],
            complement=p["complement"],
            status=p["status"],
            actor=actor["id"],
        )
    for line in p["lines"]:
        line_id = uid()
        execute(
            c,
            "INSERT INTO v48_movement_classification_lines(id,company_id,"
            "classification_id,amount_minor,category_id,purpose,competenc"
            "e,cost_center,asset_id,contract_id,charge_id,note) VALUES(:i"
            "d,:company,:classification,:amount_minor,:category_id,:purpo"
            "se,:competence,:cost_center,:asset_id,:contract_id,:charge_i"
            "d,:note)",
            id=line_id,
            company=company,
            classification=identifier,
            **{k: v for k, v in line.items() if k != "document_ids"},
        )
        for document in line["document_ids"]:
            execute(
                c,
                "INSERT INTO v48_classification_documents(id,company_id,line_"
                "id,document_id) VALUES(:id,:company,:line,:document)",
                id=uid(),
                company=company,
                line=line_id,
                document=document,
            )
    audit(
        c,
        actor,
        company,
        "MovementClassified",
        movement_id,
        {
            "before": {"record": prior, "lines": before},
            "after": p,
            "version": version + 1,
        },
    )
    return {"id": str(identifier), "version": version + 1}
