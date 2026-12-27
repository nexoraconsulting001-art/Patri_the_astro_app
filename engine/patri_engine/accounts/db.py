"""PostgreSQL access for accounts. Works with any Postgres 15+: the "db"
service in docker-compose.yml or a hosted one such as Supabase; only
DATABASE_URL changes.

Two kinds of transaction:
  user_tx(user_id)  everything done for a signed-in user. Runs as patri_app
                    under row-level security, so it reaches only their rows.
  system_tx()       sign-in, session lookup and account deletion only.
"""

from __future__ import annotations

import os
import threading
from contextlib import contextmanager
from datetime import datetime, timezone
from importlib import resources
from uuid import UUID

from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

_pool: ConnectionPool | None = None
_lock = threading.Lock()
MIGRATION_LOCK = 727284  # any fixed number: one process migrates at a time


def accounts_enabled() -> bool:
    return bool(os.environ.get("DATABASE_URL"))


def now() -> datetime:
    """The server's clock. Tests replace it."""
    return datetime.now(timezone.utc)


def _get_pool() -> ConnectionPool:
    global _pool
    with _lock:
        if _pool is None:
            _pool = ConnectionPool(
                os.environ["DATABASE_URL"], min_size=1, max_size=10, timeout=10, open=True,
                check=ConnectionPool.check_connection,
                # prepare_threshold=None: hosted transaction poolers do not keep prepared statements.
                kwargs={"row_factory": dict_row, "prepare_threshold": None},
            )
        return _pool


def close_pool() -> None:
    global _pool
    with _lock:
        if _pool is not None:
            _pool.close()
            _pool = None


@contextmanager
def system_tx():
    with _get_pool().connection() as conn:
        yield conn


@contextmanager
def user_tx(user_id: UUID):
    with _get_pool().connection() as conn:
        # Both settings end with the transaction, so a pooled connection never carries a user over.
        conn.execute("SELECT set_config('patri.user_id', %s, true)", (str(user_id),))
        conn.execute("SET LOCAL ROLE patri_app")
        yield conn


def migrate() -> list[str]:
    """Applies the SQL files in migrations/ that this database has not had yet."""
    folder = resources.files(__package__) / "migrations"
    files = sorted((f for f in folder.iterdir() if f.name.endswith(".sql")), key=lambda f: f.name)
    done = []
    with system_tx() as conn:
        conn.execute("SELECT pg_advisory_xact_lock(%s)", (MIGRATION_LOCK,))
        conn.execute("CREATE SCHEMA IF NOT EXISTS patri")
        conn.execute("CREATE TABLE IF NOT EXISTS patri.migrations (name text PRIMARY KEY, at timestamptz NOT NULL DEFAULT now())")
        applied = {r["name"] for r in conn.execute("SELECT name FROM patri.migrations")}
        for f in files:
            if f.name not in applied:
                conn.execute(f.read_text(encoding="utf-8"))
                conn.execute("INSERT INTO patri.migrations (name) VALUES (%s)", (f.name,))
                done.append(f.name)
    return done
