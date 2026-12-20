"""Alembic environment (async).

The database URL comes from the application settings (env driven, identical to
the API process) so migrations and the app can never point at different
databases. Importing ``app.core.database`` also imports every model module,
which is what populates ``Base.metadata`` for autogenerate.
"""

import asyncio
from logging.config import fileConfig

from alembic import context
from sqlalchemy import pool
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import create_async_engine

from app.core.config import settings
from app.core.database import DB_CONNECT_ARGS, Base, db_url

config = context.config

if config.config_file_name is not None:
    # Keep application loggers alive when migrations run in-process (tests):
    # the default disable_existing_loggers=True silences them for the rest of
    # the process.
    fileConfig(config.config_file_name, disable_existing_loggers=False)

# NOTE: pass the URL directly (offline) or via create_async_engine (online).
# Do NOT do config.set_main_option("sqlalchemy.url", db_url) — it goes through
# configparser, which rejects URLs whose password contains % (percent-encoded
# "@" and friends). The password in the Postgres URL comes pre-encoded, and
# the parser treats "%" as a variable interpolation marker and crashes.

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    """Run migrations without a DBAPI connection (emit SQL only)."""
    context.configure(
        url=db_url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
    )

    with context.begin_transaction():
        context.run_migrations()


def do_run_migrations(connection: Connection) -> None:
    context.configure(
        connection=connection,
        target_metadata=target_metadata,
        compare_type=True,
        compare_server_default=True,
    )

    with context.begin_transaction():
        context.run_migrations()


async def run_async_migrations() -> None:
    # NullPool: a migration run is short lived and must not leave pooled
    # asyncpg connections bound to a closing event loop. The statement cache
    # is disabled because transaction-mode poolers (Supabase pgbouncer :6543)
    # swap the backing connection between statements; cached prepared
    # statements then belong to a different session and the run fails with
    # "prepared statement already exists" (same handling as the app engine).
    connectable = create_async_engine(
        db_url,
        poolclass=pool.NullPool,
        connect_args={
            **DB_CONNECT_ARGS,
            "statement_cache_size": 0,
            "prepared_statement_cache_size": 0,
        },
    )

    async with connectable.connect() as connection:
        await connection.run_sync(do_run_migrations)

    await connectable.dispose()


def run_migrations_online() -> None:
    asyncio.run(run_async_migrations())


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
