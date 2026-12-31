"""Sign-in and sessions.

Google and Apple use OpenID Connect with the server-side code flow (state,
nonce and PKCE); the browser never sees a provider token. Phone codes work the
same way for the app but need an SMS sender, which is not chosen yet.
Launch shows Google only; the app's switches hide the other two.

Server settings (.env):
  PATRI_BASE_URL        the site's public address, e.g. https://patri.example
  GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
  APPLE_CLIENT_ID, APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY (.p8 text)
  PATRI_SMS_SENDER      "console" prints codes to the log; local addresses only

A session is a random token in an HttpOnly cookie; the database keeps its hash.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import logging
import os
import re
import secrets
import time
from dataclasses import dataclass
from datetime import timedelta
from functools import lru_cache
from urllib.parse import urlencode, urlsplit
from uuid import UUID

import httpx
import jwt
from fastapi import HTTPException, Request
from fastapi.responses import RedirectResponse, Response

from . import db

log = logging.getLogger("patri.accounts")

SESSION_DAYS = 60
FLOW_SECONDS = 600
CODE_MINUTES = 5
CODE_ATTEMPTS = 5
CODES_PER_HOUR = 3
_MOBILE = re.compile(r"^(?:\+91)?([6-9]\d{9})$")


class SignInFailed(Exception):
    """The provider's reply could not be trusted or used. The message is for the log only."""


# ---- the site's address and cookies ----

def base_url() -> str:
    return os.environ.get("PATRI_BASE_URL", "").rstrip("/")


def _secure() -> bool:
    return base_url().startswith("https://")


def _is_local() -> bool:
    return urlsplit(base_url()).hostname in ("localhost", "127.0.0.1")


def _cookie_name(name: str) -> str:
    # __Host- makes the browser insist on https, this exact host and path "/".
    return f"__Host-{name}" if _secure() else name


def check_origin(request: Request) -> None:
    """Refuses changes sent from another website using the visitor's cookie."""
    if request.method not in ("GET", "HEAD") and request.headers.get("origin") != base_url():
        raise HTTPException(status_code=403, detail="wrong origin")


# ---- sessions ----

def _hash(token: str) -> bytes:
    return hashlib.sha256(token.encode()).digest()


def start_session(response: Response, user_id: UUID) -> None:
    token = secrets.token_urlsafe(32)
    now = db.now()
    with db.system_tx() as conn:
        conn.execute("DELETE FROM patri.sessions WHERE expires_at < %s", (now,))
        conn.execute("INSERT INTO patri.sessions (token_hash, user_id, expires_at) VALUES (%s, %s, %s)",
                     (_hash(token), user_id, now + timedelta(days=SESSION_DAYS)))
    response.set_cookie(_cookie_name("patri_session"), token, max_age=SESSION_DAYS * 86400, path="/",
                        httponly=True, secure=_secure(), samesite="lax")


def end_session(request: Request, response: Response) -> None:
    token = request.cookies.get(_cookie_name("patri_session"))
    if token:
        with db.system_tx() as conn:
            conn.execute("DELETE FROM patri.sessions WHERE token_hash = %s", (_hash(token),))
    clear_session_cookie(response)


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(_cookie_name("patri_session"), path="/", httponly=True, secure=_secure(), samesite="lax")


def require_user(request: Request) -> UUID:
    """FastAPI dependency: the signed-in user's id, or 401."""
    check_origin(request)
    token = request.cookies.get(_cookie_name("patri_session"))
    row = None
    if token:
        with db.system_tx() as conn:
            row = conn.execute("SELECT user_id FROM patri.sessions WHERE token_hash = %s AND expires_at > %s",
                               (_hash(token), db.now())).fetchone()
    if row is None:
        raise HTTPException(status_code=401, detail="not signed in")
    return row["user_id"]


def find_or_create_user(provider: str, subject: str, name: str = "", email: str | None = None,
                        mobile: str | None = None) -> UUID:
    with db.system_tx() as conn:
        # One sign-in at a time per person, so a double tap cannot create two accounts.
        conn.execute("SELECT pg_advisory_xact_lock(hashtextextended(%s, 0))", (f"{provider}:{subject}",))
        row = conn.execute("SELECT user_id FROM patri.identities WHERE provider = %s AND subject = %s",
                           (provider, subject)).fetchone()
        if row:
            if email:
                conn.execute("UPDATE patri.users SET email = %s WHERE id = %s", (email, row["user_id"]))
            return row["user_id"]
        user_id = conn.execute(
            "INSERT INTO patri.users (name, email, mobile, provider) VALUES (%s, %s, %s, %s) RETURNING id",
            (name[:80], email, mobile, provider)).fetchone()["id"]
        conn.execute("INSERT INTO patri.identities (provider, subject, user_id) VALUES (%s, %s, %s)",
                     (provider, subject, user_id))
        return user_id


# ---- Google and Apple ----

@dataclass(frozen=True)
class Provider:
    name: str
    issuer: str
    client_id: str
    client_secret: str
    scope: str
    extra: tuple[tuple[str, str], ...]
    # Apple posts its reply from its own site, which a SameSite=Lax cookie would not accompany.
    posts_back: bool = False

    @property
    def redirect_uri(self) -> str:
        return f"{base_url()}/api/auth/{self.name}/callback"


def _apple_secret(client_id: str) -> str:
    """Apple's client secret is a short-lived token signed with the key from the developer account."""
    now = int(time.time())
    return jwt.encode(
        {"iss": os.environ["APPLE_TEAM_ID"], "iat": now, "exp": now + 600, "aud": "https://appleid.apple.com", "sub": client_id},
        os.environ["APPLE_PRIVATE_KEY"].replace("\\n", "\n"), algorithm="ES256", headers={"kid": os.environ["APPLE_KEY_ID"]})


def provider(name: str) -> Provider | None:
    """None when the provider is unknown or its keys are not set."""
    env = os.environ.get
    if not base_url():
        return None
    if name == "google" and env("GOOGLE_CLIENT_ID") and env("GOOGLE_CLIENT_SECRET"):
        return Provider("google", env("GOOGLE_ISSUER") or "https://accounts.google.com", env("GOOGLE_CLIENT_ID"),
                        env("GOOGLE_CLIENT_SECRET"), "openid email profile", (("prompt", "select_account"),))
    if name == "apple" and all(env(k) for k in ("APPLE_CLIENT_ID", "APPLE_TEAM_ID", "APPLE_KEY_ID", "APPLE_PRIVATE_KEY")):
        return Provider("apple", "https://appleid.apple.com", env("APPLE_CLIENT_ID"), _apple_secret(env("APPLE_CLIENT_ID")),
                        "name email", (("response_mode", "form_post"),), posts_back=True)
    return None


@lru_cache(maxsize=8)
def _discover(issuer: str) -> dict:
    r = httpx.get(f"{issuer}/.well-known/openid-configuration", timeout=10)
    r.raise_for_status()
    return r.json()


@lru_cache(maxsize=8)
def _signing_keys(url: str) -> jwt.PyJWKClient:
    return jwt.PyJWKClient(url, timeout=10)


def begin(p: Provider) -> RedirectResponse:
    flow = {"state": secrets.token_urlsafe(24), "nonce": secrets.token_urlsafe(24), "verifier": secrets.token_urlsafe(48)}
    challenge = base64.urlsafe_b64encode(hashlib.sha256(flow["verifier"].encode()).digest()).rstrip(b"=").decode()
    query = urlencode({
        "client_id": p.client_id, "redirect_uri": p.redirect_uri, "response_type": "code", "scope": p.scope,
        "state": flow["state"], "nonce": flow["nonce"], "code_challenge": challenge, "code_challenge_method": "S256",
        **dict(p.extra),
    })
    res = RedirectResponse(f"{_discover(p.issuer)['authorization_endpoint']}?{query}", status_code=302,
                           headers={"Cache-Control": "no-store"})
    value = base64.urlsafe_b64encode(json.dumps(flow).encode()).decode()
    res.set_cookie(_cookie_name("patri_flow"), value, max_age=FLOW_SECONDS, path="/", httponly=True,
                   secure=_secure(), samesite="none" if p.posts_back else "lax")
    return res


def finish(p: Provider, request: Request, code: str, state: str) -> dict:
    """Checks the provider's reply and returns the identity token's claims."""
    try:
        flow = json.loads(base64.urlsafe_b64decode(request.cookies[_cookie_name("patri_flow")]))
        expected = (flow["state"], flow["nonce"], flow["verifier"])
    except (KeyError, ValueError, TypeError) as e:
        raise SignInFailed("no sign-in in progress in this browser") from e
    if not hmac.compare_digest(str(expected[0]).encode(), state.encode()):
        raise SignInFailed("state does not match")
    try:
        meta = _discover(p.issuer)
        r = httpx.post(meta["token_endpoint"], timeout=10, data={
            "grant_type": "authorization_code", "code": code, "redirect_uri": p.redirect_uri,
            "client_id": p.client_id, "client_secret": p.client_secret, "code_verifier": expected[2]})
        if r.status_code != 200:
            raise SignInFailed(f"token endpoint replied {r.status_code}")
        id_token = r.json()["id_token"]
        key = _signing_keys(meta["jwks_uri"]).get_signing_key_from_jwt(id_token)
        claims = jwt.decode(
            id_token, key.key, algorithms=["RS256"], audience=p.client_id,
            # Google may leave out "https://" in the issuer.
            issuer=[p.issuer, p.issuer.removeprefix("https://")],
            leeway=60, options={"require": ["exp", "iat", "aud", "iss", "sub"]})
    except (httpx.HTTPError, jwt.PyJWTError, KeyError, ValueError) as e:
        raise SignInFailed(type(e).__name__) from e
    if not hmac.compare_digest(str(claims.get("nonce", "")).encode(), str(expected[1]).encode()):
        raise SignInFailed("nonce does not match")
    return claims


def clear_flow_cookie(response: Response, p: Provider) -> None:
    response.delete_cookie(_cookie_name("patri_flow"), path="/", httponly=True, secure=_secure(),
                           samesite="none" if p.posts_back else "lax")


# ---- phone codes (hidden at launch) ----

def normalise_mobile(text: str) -> str | None:
    m = _MOBILE.match(re.sub(r"[\s-]", "", text))
    return f"+91{m.group(1)}" if m else None


def phone_available() -> bool:
    return os.environ.get("PATRI_SMS_SENDER") == "console" and _is_local()


def send_code(mobile: str) -> None:
    """Sends a new six-digit code. At most CODES_PER_HOUR per number."""
    now = db.now()
    code = f"{secrets.randbelow(10**6):06d}"
    with db.system_tx() as conn:
        conn.execute("SELECT pg_advisory_xact_lock(hashtextextended(%s, 0))", (f"phone-code:{mobile}",))
        old = conn.execute("SELECT * FROM patri.phone_codes WHERE mobile = %s", (mobile,)).fetchone()
        same_hour = old is not None and now - old["window_start"] < timedelta(hours=1)
        if same_hour and old["sent_count"] >= CODES_PER_HOUR:
            raise HTTPException(status_code=429, detail="too many codes")
        conn.execute(
            "INSERT INTO patri.phone_codes (mobile, code_hash, expires_at, attempts, sent_count, window_start)"
            " VALUES (%s, %s, %s, 0, %s, %s) ON CONFLICT (mobile) DO UPDATE SET code_hash = excluded.code_hash,"
            " expires_at = excluded.expires_at, attempts = 0, sent_count = excluded.sent_count, window_start = excluded.window_start",
            (mobile, _hash(f"{mobile}:{code}"), now + timedelta(minutes=CODE_MINUTES),
             old["sent_count"] + 1 if same_hour else 1, old["window_start"] if same_hour else now))
    # The real SMS service plugs in here once it is registered (DLT approval in India).
    log.warning("Phone code for %s: %s", mobile, code)


def check_code(mobile: str, code: str) -> bool:
    """True once for the right code. Wrong tries are counted before the answer is given."""
    with db.system_tx() as conn:
        row = conn.execute(
            "UPDATE patri.phone_codes SET attempts = attempts + 1 WHERE mobile = %s AND expires_at > %s AND attempts < %s RETURNING code_hash",
            (mobile, db.now(), CODE_ATTEMPTS)).fetchone()
        ok = row is not None and hmac.compare_digest(bytes(row["code_hash"]), _hash(f"{mobile}:{code}"))
        if ok:  # used up, but the row stays so the hourly limit still counts
            conn.execute("UPDATE patri.phone_codes SET expires_at = %s WHERE mobile = %s", (db.now(), mobile))
        return ok
