"""Alembic environment for the PostgreSQL materialization schema."""

from __future__ import annotations

from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

from erp_docflow_api.configuration import get_database_url
from erp_docflow_api.persistence.postgresql.metadata import metadata
from erp_docflow_api.v48.metadata import register_schema

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

register_schema(metadata)
target_metadata = metadata


def _database_url() -> str:
    return get_database_url()


def run_migrations_offline() -> None:
    """Run migrations without creating an Engine."""

    context.configure(
        url=_database_url(),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_server_default=True,
        compare_type=True,
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations with a synchronous psycopg connection."""

    escaped_url = _database_url().replace("%", "%%")
    configuration = config.get_section(config.config_ini_section, {})
    configuration["sqlalchemy.url"] = escaped_url
    connectable = engine_from_config(
        configuration,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_server_default=True,
            compare_type=True,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
