"""Question credits, decided by the server's clock and kept in a ledger.

The rules are those of src/domain/questionBank.ts:
  3 at signup; +1 for each India-time day Aaj ka Rashifal is viewed (not on the
  signup day); every Monday 00:00 IST a balance above 3 becomes 3, with no top-up.

Every change locks the user's bank row first, so two requests at the same
moment cannot both spend the last question.

To charge for an answer:

    with charge_question(user_id, request_id) as charge:
        answer = ...                      # slow work; no transaction is open
        charge.save(profile_id, question, answer)

For a reply that costs nothing, call save(..., free=True): it is kept in the
history and the question is refunded.

A question is charged only if its answer is saved. If the block raises or ends
without save(), the question is refunded; if the server dies midway, it is
refunded the next time the bank is read after UNSETTLED_AFTER.
"""

from __future__ import annotations

from contextlib import contextmanager
from datetime import date, datetime, timedelta, timezone
from uuid import UUID

from psycopg.types.json import Jsonb

from . import db

WELCOME_QUESTIONS = 3
WEEKLY_KEEP = 3
IST = timezone(timedelta(hours=5, minutes=30))
UNSETTLED_AFTER = timedelta(minutes=10)


class NoQuestionsLeft(Exception):
    pass


class AlreadyAsked(Exception):
    """This request id was used before. Its answer, if saved, is in the history."""


def ist_day(at: datetime) -> date:
    return at.astimezone(IST).date()


def week_start(at: datetime) -> date:
    d = ist_day(at)
    return d - timedelta(days=d.weekday())


def _change(conn, bank: dict, delta: int, reason: str, reference: str, at: datetime) -> None:
    """Moves the balance and writes the ledger row for it. The bank row must be locked."""
    bank["balance"] += delta
    conn.execute("UPDATE patri.question_bank SET balance = %s WHERE user_id = %s", (bank["balance"], bank["user_id"]))
    conn.execute(
        "INSERT INTO patri.credit_ledger (user_id, reason, reference, delta, balance_after, at) VALUES (%s, %s, %s, %s, %s, %s)",
        (bank["user_id"], reason, reference, delta, bank["balance"], at),
    )


def open_bank(conn, user_id: UUID) -> None:
    """The welcome questions, once per account."""
    at = db.now()
    bank = conn.execute(
        "INSERT INTO patri.question_bank (user_id, balance, signup_day, trimmed_week) VALUES (%s, 0, %s, %s)"
        " ON CONFLICT DO NOTHING RETURNING *",
        (user_id, ist_day(at), week_start(at)),
    ).fetchone()
    if bank:
        _change(conn, bank, WELCOME_QUESTIONS, "welcome", "signup", at)


def current_bank(conn, user_id: UUID) -> dict | None:
    """Locks the bank and brings it up to date: refunds lost questions, then applies the Monday trim."""
    bank = conn.execute("SELECT * FROM patri.question_bank WHERE user_id = %s FOR UPDATE", (user_id,)).fetchone()
    if bank is None:
        return None
    at = db.now()
    lost = conn.execute(
        "SELECT reference FROM patri.credit_ledger q WHERE user_id = %s AND reason = 'question' AND NOT settled AND at < %s"
        " AND NOT EXISTS (SELECT 1 FROM patri.credit_ledger r WHERE r.user_id = q.user_id AND r.reason = 'refund' AND r.reference = q.reference)",
        (user_id, at - UNSETTLED_AFTER),
    ).fetchall()
    for q in lost:
        _change(conn, bank, 1, "refund", q["reference"], at)
    week = week_start(at)
    if week > bank["trimmed_week"]:
        if bank["balance"] > WEEKLY_KEEP:
            _change(conn, bank, WEEKLY_KEEP - bank["balance"], "trim", week.isoformat(), at)
        conn.execute("UPDATE patri.question_bank SET trimmed_week = %s WHERE user_id = %s", (week, user_id))
        bank["trimmed_week"] = week
    return bank


def credit_today_view(conn, user_id: UUID) -> str:
    """'credited', 'already' or 'signupDay', as the app's notice expects."""
    bank = current_bank(conn, user_id)
    if bank is None:
        return "already"
    at = db.now()
    day = ist_day(at)
    if day == bank["signup_day"]:
        return "signupDay"
    # Not just "a different day": if the server clock is ever set back, no day is paid twice.
    if bank["last_credit_day"] is not None and day <= bank["last_credit_day"]:
        return "already"
    _change(conn, bank, 1, "daily", day.isoformat(), at)
    conn.execute("UPDATE patri.question_bank SET last_credit_day = %s WHERE user_id = %s", (day, user_id))
    return "credited"


class Charge:
    def __init__(self, user_id: UUID, request_id: str):
        self.user_id = user_id
        self.request_id = request_id
        self.final = False

    def save(self, profile_id: UUID | str, question: str, answer: dict, free: bool = False) -> None:
        """Stores the answer in the user's history and, unless it is free, makes the charge final."""
        with db.user_tx(self.user_id) as conn:
            conn.execute(
                "INSERT INTO patri.samvad_entries (user_id, id, profile_id, question, answer, asked_at)"
                " VALUES (%s, %s, %s, %s, %s, %s)",
                (self.user_id, self.request_id, profile_id, question, Jsonb(answer), db.now()),
            )
            if free:
                return
            conn.execute(
                "UPDATE patri.credit_ledger SET settled = true WHERE user_id = %s AND reason = 'question' AND reference = %s",
                (self.user_id, self.request_id),
            )
        self.final = True


@contextmanager
def charge_question(user_id: UUID, request_id: str):
    with db.user_tx(user_id) as conn:
        bank = current_bank(conn, user_id)
        used = conn.execute(
            "SELECT 1 FROM patri.credit_ledger WHERE user_id = %s AND reason = 'question' AND reference = %s",
            (user_id, request_id),
        ).fetchone()
        if used:
            raise AlreadyAsked(request_id)
        if bank is None or bank["balance"] < 1:
            raise NoQuestionsLeft()
        _change(conn, bank, -1, "question", request_id, db.now())
    charge = Charge(user_id, request_id)
    try:
        yield charge
    finally:
        if not charge.final:
            with db.user_tx(user_id) as conn:
                bank = current_bank(conn, user_id)
                refunded = conn.execute(
                    "SELECT 1 FROM patri.credit_ledger WHERE user_id = %s AND reason = 'refund' AND reference = %s",
                    (user_id, request_id),
                ).fetchone()
                if bank and not refunded:
                    _change(conn, bank, 1, "refund", request_id, db.now())


def saved_answer(user_id: UUID, request_id: str) -> dict | None:
    with db.user_tx(user_id) as conn:
        row = conn.execute("SELECT answer FROM patri.samvad_entries WHERE user_id = %s AND id = %s", (user_id, request_id)).fetchone()
    return row["answer"] if row else None
