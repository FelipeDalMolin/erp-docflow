"""Short PostgreSQL transactions; no inference under database locks."""

import hashlib
import json
from contextlib import contextmanager
from functools import lru_cache
from uuid import uuid4

from sqlalchemy import create_engine, text

from erp_docflow_api.configuration import get_database_url


@lru_cache
def engine():
    return create_engine(
        get_database_url(),
        pool_size=8,
        max_overflow=4,
        pool_pre_ping=True,
        hide_parameters=True,
    )


@contextmanager
def transaction():
    with engine().begin() as connection:
        yield connection


def uid():
    return str(uuid4())


def jdump(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, default=str)


def digest(value):
    return hashlib.sha256(jdump(value).encode()).hexdigest()


def one(c, sql, **params):
    row = c.execute(text(sql), params).mappings().first()
    return dict(row) if row else None


def rows(c, sql, **params):
    return [dict(row) for row in c.execute(text(sql), params).mappings()]


def execute(c, sql, **params):
    return c.execute(text(sql), params)


def audit(c, actor, company, event, entity, details):
    execute(
        c,
        (
            "INSERT INTO v48_audit(id,tenant_id,company_id,actor_id,eve"
            "nt,entity_id,details)\n        "
            "VALUES(:id,:tenant,:company,:actor,:event,:entity,CAST(:de"
            "tails AS jsonb))"
        ),
        id=uid(),
        tenant=actor["tenant_id"],
        company=company,
        actor=actor["id"],
        event=event,
        entity=entity,
        details=jdump(details),
    )
