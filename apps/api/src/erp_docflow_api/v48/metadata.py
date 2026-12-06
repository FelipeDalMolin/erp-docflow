"""Frozen SQLAlchemy declarations for Alembic drift checks, never live reflect."""

import json
from pathlib import Path

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql as pg
from sqlalchemy.sql.elements import conv


def register_schema(metadata):
    manifest = json.loads(Path(__file__).with_name("schema_manifest.json").read_text())
    for item in manifest:
        if item["name"] in metadata.tables:
            continue
        columns = []
        for column in item["columns"]:
            kind = column["type"]
            if kind == "UUID":
                datatype = pg.UUID(as_uuid=True)
            elif kind == "JSONB":
                datatype = pg.JSONB()
            elif kind == "TIMESTAMP":
                datatype = sa.TIMESTAMP(timezone=column["timezone"])
            elif kind == "CHAR":
                datatype = sa.CHAR(column["length"])
            else:
                datatype = {
                    "TEXT": sa.Text,
                    "INTEGER": sa.Integer,
                    "BIGINT": sa.BigInteger,
                    "BOOLEAN": sa.Boolean,
                    "DATE": sa.Date,
                }[kind]()
            columns.append(
                sa.Column(
                    column["name"],
                    datatype,
                    nullable=column["nullable"],
                    server_default=sa.text(column["default"])
                    if column["default"] is not None
                    else None,
                )
            )
        table = sa.Table(item["name"], metadata, *columns)
        table.append_constraint(
            sa.PrimaryKeyConstraint(
                *item["pk"]["constrained_columns"], name=conv(item["pk"]["name"])
            )
        )
        for unique in item["unique"]:
            table.append_constraint(
                sa.UniqueConstraint(*unique["column_names"], name=conv(unique["name"]))
            )
        for foreign in item["foreign"]:
            table.append_constraint(
                sa.ForeignKeyConstraint(
                    foreign["constrained_columns"],
                    [
                        foreign["referred_table"] + "." + c
                        for c in foreign["referred_columns"]
                    ],
                    name=conv(foreign["name"]),
                    use_alter=item["name"] == "v48_forecasts",
                    **foreign.get("options", {}),
                )
            )
        for check in item["checks"]:
            table.append_constraint(
                sa.CheckConstraint(check["sqltext"], name=conv(check["name"]))
            )
        for index in item["indexes"]:
            sa.Index(
                index["name"],
                *[table.c[c] for c in index["columns"]],
                unique=index["unique"],
                postgresql_where=sa.text(index["where"]) if index["where"] else None,
            )
