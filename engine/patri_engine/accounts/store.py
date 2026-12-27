"""Reads and writes one user's saved data, in the app's own shapes (src/domain/types.ts).

Every function takes a connection from db.user_tx(), so row-level security
applies on top of the user_id in each query.
"""

from __future__ import annotations

from datetime import date, datetime, time, timedelta
from typing import Literal
from uuid import UUID
from zoneinfo import available_timezones

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from pydantic.alias_generators import to_camel

from . import db
from .credits import IST, current_bank, open_bank

MAX_PROFILES = 25
HISTORY_SHOWN = 100
GUIDANCE_KEPT = 30


class Model(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, str_strip_whitespace=True)


class BirthIn(Model):
    date: date
    time: str | None = Field(default=None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    time_unknown: bool
    place: str = Field(min_length=1, max_length=160)
    place_id: int | None = None
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    time_zone: str

    @field_validator("date")
    @classmethod
    def _date(cls, v: date) -> date:
        # A day's grace: it can already be tomorrow where the baby was born.
        if v.year < 1900 or v > db.now().date() + timedelta(days=1):
            raise ValueError("date of birth is out of range")
        return v

    @field_validator("time_zone")
    @classmethod
    def _zone(cls, v: str) -> str:
        if v not in available_timezones():
            raise ValueError("unknown time zone")
        return v

    @model_validator(mode="after")
    def _time(self):
        if self.time_unknown:
            self.time = None
        elif self.time is None:
            raise ValueError("time of birth is missing")
        return self


class ProfileIn(Model):
    name: str = Field(min_length=1, max_length=80)
    relation: Literal["self", "father", "mother", "partner", "child", "sibling", "other"]
    gender: Literal["female", "male", "other"]
    birth: BirthIn


def _ms(at: datetime) -> int:
    return int(at.timestamp() * 1000)


def _iso(d: date | None) -> str | None:
    return d.isoformat() if d else None


def profile_json(r: dict) -> dict:
    return {
        "id": str(r["id"]), "userId": str(r["user_id"]), "name": r["name"], "relation": r["relation"], "gender": r["gender"],
        "birth": {
            "date": r["birth_date"].isoformat(), "time": r["birth_time"].strftime("%H:%M") if r["birth_time"] else None,
            "timeUnknown": r["birth_time"] is None, "place": r["place"], "placeId": r["place_id"],
            "lat": r["lat"], "lon": r["lon"], "timeZone": r["time_zone"],
        },
    }


def account_state(conn, user_id: UUID) -> dict:
    """Everything the app shows for this user."""
    bank = current_bank(conn, user_id)
    u = conn.execute("SELECT * FROM patri.users WHERE id = %s", (user_id,)).fetchone()
    profiles = conn.execute("SELECT * FROM patri.profiles WHERE user_id = %s ORDER BY created_at, id", (user_id,)).fetchall()
    history = conn.execute(
        "SELECT e.* FROM patri.samvad_entries e JOIN patri.profiles p ON p.id = e.profile_id"
        " WHERE e.user_id = %s AND e.asked_at >= p.birth_changed_at ORDER BY e.asked_at DESC LIMIT %s",
        (user_id, HISTORY_SHOWN)).fetchall()
    guidance = conn.execute("SELECT * FROM patri.guidance_log WHERE user_id = %s ORDER BY day DESC LIMIT %s",
                            (user_id, GUIDANCE_KEPT * MAX_PROFILES)).fetchall()
    verses = conn.execute("SELECT * FROM patri.saved_verses WHERE user_id = %s ORDER BY saved_at", (user_id,)).fetchall()
    s = conn.execute("SELECT * FROM patri.sankalps WHERE user_id = %s", (user_id,)).fetchone()
    sankalp = None
    if s:
        sankalp = {"day": s["day"].isoformat(), "text": s["text"], "done": s["done"]}
        if s["followed_through"] is not None:
            sankalp["followedThrough"] = s["followed_through"]
    return {
        "user": {"id": str(u["id"]), "name": u["name"], "email": u["email"], "mobile": u["mobile"], "provider": u["provider"],
                 "language": u["language"], "createdAt": _ms(u["created_at"])},
        "language": u["language"],
        "profiles": [profile_json(p) for p in profiles],
        "activeProfileId": str(u["active_profile_id"]) if u["active_profile_id"] else None,
        "bank": {"balance": bank["balance"], "signupDay": _iso(bank["signup_day"]), "lastCreditDay": _iso(bank["last_credit_day"]),
                 "trimmedWeek": _iso(bank["trimmed_week"])} if bank else None,
        "history": [{"id": h["id"], "profileId": str(h["profile_id"]), "question": h["question"], "answer": h["answer"],
                     "askedAt": _ms(h["asked_at"]), "isSample": False} for h in history],
        "guidanceLog": [{"profileId": str(g["profile_id"]), "day": g["day"].isoformat(), "verseIds": g["verse_ids"]} for g in guidance],
        "savedVerses": [{"verseId": v["verse_id"], "savedAt": _ms(v["saved_at"])} for v in verses],
        "sankalp": sankalp,
    }


def get_profile(user_id: UUID, profile_id: UUID | str) -> dict | None:
    """One of the user's profiles with birth details, or None if it is not theirs."""
    try:
        pid = UUID(str(profile_id))
    except ValueError:
        return None
    with db.user_tx(user_id) as conn:
        r = conn.execute("SELECT * FROM patri.profiles WHERE id = %s AND user_id = %s", (pid, user_id)).fetchone()
    return profile_json(r) if r else None


def _birth_columns(b: BirthIn) -> tuple:
    return (b.date, time.fromisoformat(b.time) if b.time else None, b.place, b.place_id, b.lat, b.lon, b.time_zone)


def add_profile(conn, user_id: UUID, p: ProfileIn) -> UUID | None:
    """None when the user already has MAX_PROFILES."""
    # Lock the user's row so parallel requests cannot pass the limit together.
    conn.execute("SELECT 1 FROM patri.users WHERE id = %s FOR UPDATE", (user_id,))
    n = conn.execute("SELECT count(*) AS n FROM patri.profiles WHERE user_id = %s", (user_id,)).fetchone()["n"]
    if n >= MAX_PROFILES:
        return None
    return conn.execute(
        "INSERT INTO patri.profiles (user_id, name, relation, gender, birth_date, birth_time, place, place_id, lat, lon, time_zone, birth_changed_at)"
        " VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING id",
        (user_id, p.name, p.relation, p.gender, *_birth_columns(p.birth), db.now())).fetchone()["id"]


def complete_signup(conn, user_id: UUID, p: ProfileIn, mobile: str | None, language: str) -> None:
    """Saves the user's own birth details and opens the bank. Sending it twice changes nothing."""
    conn.execute("SELECT 1 FROM patri.users WHERE id = %s FOR UPDATE", (user_id,))
    if conn.execute("SELECT 1 FROM patri.profiles WHERE user_id = %s AND relation = 'self'", (user_id,)).fetchone():
        return
    pid = add_profile(conn, user_id, p)
    conn.execute("UPDATE patri.users SET name = %s, mobile = coalesce(%s, mobile), language = %s, active_profile_id = %s WHERE id = %s",
                 (p.name, mobile, language, pid, user_id))
    open_bank(conn, user_id)


def edit_profile(conn, user_id: UUID, profile_id: UUID, p: ProfileIn) -> bool:
    old = conn.execute("SELECT * FROM patri.profiles WHERE id = %s AND user_id = %s FOR UPDATE", (profile_id, user_id)).fetchone()
    if old is None or (old["relation"] == "self") != (p.relation == "self"):
        return False
    new = _birth_columns(p.birth)
    # The place's label does not affect the chart; date, time, coordinates and zone do.
    changed = (old["birth_date"], old["birth_time"], old["lat"], old["lon"], old["time_zone"]) != (new[0], new[1], *new[4:])
    conn.execute(
        "UPDATE patri.profiles SET name = %s, relation = %s, gender = %s, birth_date = %s, birth_time = %s, place = %s,"
        " place_id = %s, lat = %s, lon = %s, time_zone = %s, birth_changed_at = CASE WHEN %s THEN %s ELSE birth_changed_at END"
        " WHERE id = %s",
        (p.name, p.relation, p.gender, *new, changed, db.now(), profile_id))
    if changed:  # verses already picked were picked for the old chart
        conn.execute("DELETE FROM patri.guidance_log WHERE user_id = %s AND profile_id = %s AND day >= %s",
                     (user_id, profile_id, db.now().astimezone(IST).date()))
    if p.relation == "self":
        conn.execute("UPDATE patri.users SET name = %s WHERE id = %s", (p.name, user_id))
    return True


def delete_profile(conn, user_id: UUID, profile_id: UUID) -> bool:
    """Removes a family member with their answers. The user's own profile goes only with the account."""
    gone = conn.execute("DELETE FROM patri.profiles WHERE id = %s AND user_id = %s AND relation <> 'self' RETURNING id",
                        (profile_id, user_id)).fetchone()
    if gone is None:
        return False
    conn.execute("UPDATE patri.users SET active_profile_id = (SELECT id FROM patri.profiles WHERE user_id = %s AND relation = 'self')"
                 " WHERE id = %s AND active_profile_id IS NULL", (user_id, user_id))
    return True


def log_guidance(conn, user_id: UUID, profile_id: UUID, day: date, verse_ids: list[str]) -> None:
    conn.execute(
        "INSERT INTO patri.guidance_log (user_id, profile_id, day, verse_ids) SELECT user_id, id, %s, %s FROM patri.profiles"
        " WHERE id = %s AND user_id = %s ON CONFLICT DO NOTHING", (day, verse_ids, profile_id, user_id))
    conn.execute(
        "DELETE FROM patri.guidance_log WHERE user_id = %s AND profile_id = %s AND day NOT IN"
        " (SELECT day FROM patri.guidance_log WHERE user_id = %s AND profile_id = %s ORDER BY day DESC LIMIT %s)",
        (user_id, profile_id, user_id, profile_id, GUIDANCE_KEPT))
