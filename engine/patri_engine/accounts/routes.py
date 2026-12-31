"""HTTP routes: /api/auth/* (sign-in) and /api/account/* (the user's own data).

Every account change replies with the whole account state, so the app always
shows what the server saved.
"""

from __future__ import annotations

import logging
from datetime import date
from typing import Annotated, Literal
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import JSONResponse, RedirectResponse
from pydantic import Field, StringConstraints

from . import auth, db, store
from .credits import credit_today_view, ist_day
from .store import Model, ProfileIn

log = logging.getLogger("patri.accounts")
User = Annotated[UUID, Depends(auth.require_user)]
VerseId = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9._-]{1,64}$")]


def _private(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


router = APIRouter(prefix="/api", dependencies=[Depends(_private)])


# ---- sign-in ----

def _back_to_sign_in(reason: str) -> RedirectResponse:
    return RedirectResponse(f"{auth.base_url()}/sign-in?error={reason}", status_code=303, headers={"Cache-Control": "no-store"})


@router.get("/auth/{name}/start")
def start(name: Literal["google", "apple"]):
    p = auth.provider(name)
    if p is None:
        return _back_to_sign_in("unavailable")
    try:
        return auth.begin(p)
    except httpx.HTTPError:
        log.exception("%s sign-in could not start", name)
        return _back_to_sign_in("failed")


def _finish(name: str, request: Request, code: str | None, state: str | None, error: str | None):
    p = auth.provider(name)
    if p is None:
        return _back_to_sign_in("unavailable")
    if error or not code or not state:
        # Google says access_denied and Apple user_cancelled_authorize when the person backs out.
        res = _back_to_sign_in("cancelled" if error in ("access_denied", "user_cancelled_authorize") else "failed")
    else:
        try:
            claims = auth.finish(p, request, code, state)
            email = claims.get("email") if str(claims.get("email_verified", "")).lower() == "true" else None
            user_id = auth.find_or_create_user(p.name, claims["sub"], claims.get("name") or "", email)
            res = RedirectResponse(f"{auth.base_url()}/", status_code=303, headers={"Cache-Control": "no-store"})
            auth.start_session(res, user_id)
        except auth.SignInFailed as e:
            log.warning("%s sign-in refused: %s", name, e)
            res = _back_to_sign_in("failed")
    auth.clear_flow_cookie(res, p)
    return res


@router.get("/auth/google/callback")
def google_callback(request: Request, code: str | None = None, state: str | None = None, error: str | None = None):
    return _finish("google", request, code, state, error)


@router.post("/auth/apple/callback")
async def apple_callback(request: Request):
    from starlette.concurrency import run_in_threadpool

    form = await request.form()
    values = [v if isinstance(v := form.get(k), str) else None for k in ("code", "state", "error")]
    return await run_in_threadpool(_finish, "apple", request, *values)


@router.post("/auth/sign-out", status_code=204, dependencies=[Depends(auth.check_origin)])
def sign_out(request: Request):
    res = Response(status_code=204)
    auth.end_session(request, res)
    return res


class PhoneIn(Model):
    mobile: str = Field(max_length=20)


class PhoneCodeIn(PhoneIn):
    code: str = Field(pattern=r"^\d{6}$")


def _mobile(text: str) -> str:
    m = auth.normalise_mobile(text)
    if m is None:
        raise HTTPException(status_code=422, detail="not an Indian mobile number")
    return m


@router.post("/auth/phone/start", status_code=204, dependencies=[Depends(auth.check_origin)])
def phone_start(body: PhoneIn):
    if not auth.phone_available():
        raise HTTPException(status_code=503, detail="phone sign-in is not available")
    auth.send_code(_mobile(body.mobile))


@router.post("/auth/phone/verify", dependencies=[Depends(auth.check_origin)])
def phone_verify(body: PhoneCodeIn):
    if not auth.phone_available():
        raise HTTPException(status_code=503, detail="phone sign-in is not available")
    mobile = _mobile(body.mobile)
    if not auth.check_code(mobile, body.code):
        raise HTTPException(status_code=401, detail="wrong or expired code")
    res = Response(status_code=204)
    auth.start_session(res, auth.find_or_create_user("phone", mobile, mobile=mobile))
    return res


# ---- the account ----

def _state(user_id: UUID) -> dict:
    with db.user_tx(user_id) as conn:
        return store.account_state(conn, user_id)


@router.get("/account")
def read_account(user: User):
    return _state(user)


class SignupIn(Model):
    profile: ProfileIn
    mobile: str | None = Field(default=None, max_length=20)
    language: Literal["en", "hi"] = "en"


@router.post("/account/signup")
def signup(user: User, body: SignupIn):
    if body.profile.relation != "self":
        raise HTTPException(status_code=422, detail="sign-up needs your own birth details")
    mobile = _mobile(body.mobile) if body.mobile else None
    with db.user_tx(user) as conn:
        store.complete_signup(conn, user, body.profile, mobile, body.language)
        return store.account_state(conn, user)


class NewProfileIn(Model):
    profile: ProfileIn


@router.post("/account/profiles")
def add_profile(user: User, body: NewProfileIn):
    if body.profile.relation == "self":
        raise HTTPException(status_code=422, detail="your own profile already exists")
    with db.user_tx(user) as conn:
        if store.add_profile(conn, user, body.profile) is None:
            raise HTTPException(status_code=409, detail="too many profiles")
        return store.account_state(conn, user)


@router.put("/account/profiles/{profile_id}")
def edit_profile(user: User, profile_id: UUID, body: NewProfileIn):
    with db.user_tx(user) as conn:
        if not store.edit_profile(conn, user, profile_id, body.profile):
            raise HTTPException(status_code=404, detail="no such profile")
        return store.account_state(conn, user)


@router.delete("/account/profiles/{profile_id}")
def delete_profile(user: User, profile_id: UUID):
    with db.user_tx(user) as conn:
        if not store.delete_profile(conn, user, profile_id):
            raise HTTPException(status_code=404, detail="no such family profile")
        return store.account_state(conn, user)


class SettingsIn(Model):
    language: Literal["en", "hi"] | None = None
    active_profile_id: UUID | None = None


@router.put("/account/settings")
def settings(user: User, body: SettingsIn):
    with db.user_tx(user) as conn:
        if body.language:
            conn.execute("UPDATE patri.users SET language = %s WHERE id = %s", (body.language, user))
        if body.active_profile_id:
            conn.execute("UPDATE patri.users SET active_profile_id = %s WHERE id = %s"
                         " AND EXISTS (SELECT 1 FROM patri.profiles WHERE id = %s AND user_id = %s)",
                         (body.active_profile_id, user, body.active_profile_id, user))
        return store.account_state(conn, user)


@router.post("/account/today-view")
def today_view(user: User):
    with db.user_tx(user) as conn:
        notice = credit_today_view(conn, user)
        return {**store.account_state(conn, user), "lastTodayNotice": notice}


class SavedIn(Model):
    saved: bool


@router.put("/account/verses/{verse_id}")
def save_verse(user: User, verse_id: VerseId, body: SavedIn):
    with db.user_tx(user) as conn:
        if body.saved:
            conn.execute("INSERT INTO patri.saved_verses (user_id, verse_id, saved_at) VALUES (%s, %s, %s) ON CONFLICT DO NOTHING",
                         (user, verse_id, db.now()))
        else:
            conn.execute("DELETE FROM patri.saved_verses WHERE user_id = %s AND verse_id = %s", (user, verse_id))
        return store.account_state(conn, user)


class SankalpIn(Model):
    text: str = Field(min_length=1, max_length=500)
    done: bool


@router.put("/account/sankalp")
def set_sankalp(user: User, body: SankalpIn):
    with db.user_tx(user) as conn:
        conn.execute(
            "INSERT INTO patri.sankalps (user_id, day, text, done) VALUES (%s, %s, %s, %s) ON CONFLICT (user_id) DO UPDATE"
            " SET day = excluded.day, text = excluded.text, done = excluded.done, followed_through = NULL",
            (user, ist_day(db.now()), body.text, body.done))
        return store.account_state(conn, user)


class FollowedIn(Model):
    followed_through: bool


@router.put("/account/sankalp/answer")
def answer_sankalp(user: User, body: FollowedIn):
    with db.user_tx(user) as conn:
        conn.execute("UPDATE patri.sankalps SET followed_through = %s WHERE user_id = %s", (body.followed_through, user))
        return store.account_state(conn, user)


class GuidanceIn(Model):
    profile_id: UUID
    day: date
    verse_ids: list[VerseId] = Field(max_length=4)


@router.post("/account/guidance")
def log_guidance(user: User, body: GuidanceIn):
    with db.user_tx(user) as conn:
        store.log_guidance(conn, user, body.profile_id, body.day, body.verse_ids)
        return store.account_state(conn, user)


@router.get("/account/export")
def export(user: User):
    """The user's data as a file, including every credit change."""
    with db.user_tx(user) as conn:
        data = store.account_state(conn, user)
        # The whole history, not only what the app shows.
        data["history"] = [
            {"question": r["question"], "answer": r["answer"], "profileId": str(r["profile_id"]), "askedAt": r["asked_at"].isoformat()}
            for r in conn.execute("SELECT * FROM patri.samvad_entries WHERE user_id = %s ORDER BY asked_at", (user,))]
        data["credits"] = [
            {"reason": r["reason"], "change": r["delta"], "balance": r["balance_after"], "at": r["at"].isoformat()}
            for r in conn.execute("SELECT * FROM patri.credit_ledger WHERE user_id = %s ORDER BY id", (user,))]
    return JSONResponse(data, headers={"Cache-Control": "no-store", "Content-Disposition": 'attachment; filename="patri-my-data.json"'})


@router.delete("/account", status_code=204)
def delete_account(user: User):
    """Deletes the account and everything saved for it, on every device, at once."""
    with db.system_tx() as conn:
        u = conn.execute("DELETE FROM patri.users WHERE id = %s RETURNING mobile, provider", (user,)).fetchone()
        if u and u["provider"] == "phone":
            conn.execute("DELETE FROM patri.phone_codes WHERE mobile = %s", (u["mobile"],))
    # The random id only: after restoring an older backup, DEPLOY.md repeats these deletions.
    log.warning("account deleted: %s", user)
    res = Response(status_code=204)
    auth.clear_session_cookie(res)
    return res
