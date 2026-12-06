"""Add private v48 core and business relations; preserve historical migration."""

from pathlib import Path

import sqlalchemy as sa
from alembic import op

revision = "20261205_0002"
down_revision = "20260803_0001"
branch_labels = None
depends_on = None


def upgrade():
    for table in (
        "document_intake_occurrences",
        "document_envelopes",
        "file_objects",
        "audit_events",
    ):
        names = (
            op.get_bind()
            .execute(
                sa.text("""SELECT conname FROM pg_constraint
            WHERE conrelid=CAST(:table AS regclass) AND contype='c'
            AND pg_get_constraintdef(oid) LIKE '%classification%'"""),
                {"table": table},
            )
            .scalars()
            .all()
        )
        if len(names) != 1:
            raise RuntimeError("Unexpected classification constraint set")
        op.drop_constraint(op.f(names[0]), table, type_="check")
    sql = Path(__file__).with_suffix(".sql").read_text(encoding="utf-8")
    op.get_bind().exec_driver_sql(sql)


def downgrade():

    import re

    import sqlalchemy as sa

    bind = op.get_bind()
    sql = Path(__file__).with_suffix(".sql").read_text()
    tables = re.findall(r"CREATE TABLE (v48_[a-z_]+)\(", sql)
    for table in tables:
        if bind.execute(sa.text(f"SELECT EXISTS(SELECT 1 FROM {table})")).scalar():
            raise RuntimeError(
                "Refusing downgrade of populated v48; restore separately"
            )
    for table in tables:
        op.execute(f"DROP TABLE {table} CASCADE")
    op.execute("DROP FUNCTION v48_reject_history_mutation()")
    for table in (
        "document_intake_occurrences",
        "document_envelopes",
        "file_objects",
        "audit_events",
    ):
        op.drop_constraint(
            op.f("ck_" + table + "_classification_profile"), table, type_="check"
        )
        op.create_check_constraint(
            "classification_development_synthetic",
            table,
            "classification = 'development_synthetic'",
        )
