"""Spending limits for the Claude-backed endpoint.

There are no accounts on the server yet, so the question credits in the app
can be bypassed. These limits protect the Claude bill whatever the app does:

* PATRI_SAMVAD_DAILY_CALLS (default 100): Claude calls a day for everyone
  together, retries included. After that Samvad answers from the rules alone.
* PATRI_SAMVAD_IP_HOURLY (default 15) and PATRI_SAMVAD_IP_DAILY (default 40):
  questions from one address. Mobile networks share addresses, so keep these
  well above what one person asks.

Counts live in a small SQLite file (PATRI_LIMITS_DB, default in the temp
folder), shared by the server's worker processes. Addresses are stored only as
a hash and removed after a day. Days are UTC. If the file cannot be used, no
Claude call is allowed: the limit fails closed.
"""

from __future__ import annotations

import hashlib
import logging
import os
import sqlite3
import tempfile
import time
from contextlib import closing

log = logging.getLogger("patri.limits")
DAY, HOUR = 86_400, 3_600


def _setting(name: str, default: int) -> int:
    try:
        return max(0, int(os.environ.get(name, "") or default))
    except ValueError:
        return default


def _path() -> str:
    return os.environ.get("PATRI_LIMITS_DB") or os.path.join(tempfile.gettempdir(), "patri_limits.sqlite3")


def _take(buckets: list[tuple[str, int, int]], now: float | None = None) -> bool:
    """Adds one to every (name, window seconds, limit) bucket, or to none if any is full."""
    now = time.time() if now is None else now
    with closing(sqlite3.connect(_path(), timeout=5, isolation_level=None)) as db:
        db.execute("CREATE TABLE IF NOT EXISTS hits (bucket TEXT PRIMARY KEY, n INTEGER NOT NULL, ends REAL NOT NULL)")
        db.execute("BEGIN IMMEDIATE")
        try:
            db.execute("DELETE FROM hits WHERE ends <= ?", (now,))
            keys = [(f"{name}|{window}|{int(now // window)}", (now // window + 1) * window, limit)
                    for name, window, limit in buckets]
            for key, _, limit in keys:
                row = db.execute("SELECT n FROM hits WHERE bucket = ?", (key,)).fetchone()
                if (row[0] if row else 0) >= limit:
                    db.execute("COMMIT")
                    return False
            for key, ends, _ in keys:
                db.execute("INSERT INTO hits VALUES (?, 1, ?) ON CONFLICT(bucket) DO UPDATE SET n = n + 1", (key, ends))
            db.execute("COMMIT")
            return True
        except BaseException:
            db.execute("ROLLBACK")
            raise


def allow_question(address: str, now: float | None = None) -> bool:
    who = "ip:" + hashlib.sha256(address.encode()).hexdigest()[:24]
    try:
        return _take([(who, HOUR, _setting("PATRI_SAMVAD_IP_HOURLY", 15)),
                      (who, DAY, _setting("PATRI_SAMVAD_IP_DAILY", 40))], now)
    except sqlite3.Error:
        log.exception("limits file unusable")
        return True  # allow_model_call still refuses, so this costs nothing


def allow_model_call(now: float | None = None) -> bool:
    try:
        return _take([("claude", DAY, _setting("PATRI_SAMVAD_DAILY_CALLS", 100))], now)
    except sqlite3.Error:
        log.exception("limits file unusable; Claude calls are off")
        return False
