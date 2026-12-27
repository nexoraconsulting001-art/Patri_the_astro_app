from urllib.parse import parse_qs, urlsplit

import psycopg
import pytest
from account_helpers import BASE, profile
from cryptography.hazmat.primitives.asymmetric import rsa


def count(url, table):
    with psycopg.connect(url) as conn:
        return conn.execute(f"SELECT count(*) FROM patri.{table}").fetchone()[0]


def begin(c):
    r = c.get("/api/auth/google/start")
    return r, {k: v[0] for k, v in parse_qs(urlsplit(r.headers["location"]).query).items()}


def test_new_user_gets_an_account_and_no_profile_yet(sign_in):  # P3-01
    s = sign_in("asha", signed_up=False).get("/api/account").json()
    assert s["user"]["email"] == "asha@example.com" and s["user"]["provider"] == "google"
    assert s["profiles"] == [] and s["bank"] is None


def test_same_person_on_another_device_sees_the_same_account(sign_in, database_url):  # P3-02
    one = sign_in("asha")
    two = sign_in("asha", signed_up=False)
    assert one.get("/api/account").json() == two.get("/api/account").json()
    assert count(database_url, "users") == 1


def test_cancelling_leaves_no_account(browser, database_url):  # P3-03
    c = browser()
    _, q = begin(c)
    r = c.get("/api/auth/google/callback", params={"error": "access_denied", "state": q["state"]})
    assert r.headers["location"] == BASE + "/sign-in?error=cancelled"
    assert count(database_url, "users") == 0 and c.get("/api/account").status_code == 401


def test_sign_out_ends_only_this_session(sign_in, database_url):  # P3-07
    one, two = sign_in("asha"), sign_in("asha", signed_up=False)
    old = dict(one.cookies)
    assert one.post("/api/auth/sign-out").status_code == 204
    assert one.get("/api/account").status_code == 401
    one.cookies.update(old)  # a copied cookie is dead too
    assert one.get("/api/account").status_code == 401
    assert two.get("/api/account").status_code == 200


def test_session_expires(sign_in, clock):
    clock("2026-12-15T10:00:00")
    c = sign_in("asha")
    clock("2027-02-12T10:00:00")
    assert c.get("/api/account").status_code == 200
    clock("2027-02-14T10:00:00")
    assert c.get("/api/account").status_code == 401


def test_cookies_are_locked_down_and_the_token_is_not_stored(sign_in, browser, google, database_url):
    c = browser()
    start, q = begin(c)
    assert q["code_challenge_method"] == "S256" and q["redirect_uri"] == BASE + "/api/auth/google/callback"
    done = c.get("/api/auth/google/callback", params={"code": google.sign_code(q, "asha"), "state": q["state"]})
    for header in (start.headers["set-cookie"], done.headers["set-cookie"]):
        assert "HttpOnly" in header and "Secure" in header and "SameSite=lax" in header and "__Host-" in header
    token = c.cookies["__Host-patri_session"]
    with psycopg.connect(database_url) as conn:
        assert token.encode() not in bytes(conn.execute("SELECT token_hash FROM patri.sessions").fetchone()[0])


def test_forged_replies_are_refused(browser, google, database_url):
    def attempt(state=None, **claims):
        c = browser()
        _, q = begin(c)
        google.claims_override = claims
        r = c.get("/api/auth/google/callback", params={"code": google.sign_code(q, "asha"), "state": state or q["state"]})
        assert r.headers["location"] == BASE + "/sign-in?error=failed"
        assert c.get("/api/account").status_code == 401

    attempt(state="someone-elses")
    attempt(nonce="replayed")
    attempt(aud="another-app")
    attempt(iss="https://evil.example")
    attempt(exp=1_000_000_000)
    google.signing_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    attempt()
    google.signing_key = google.key
    # A reply opened in a browser that did not start the sign-in.
    google.claims_override = {}
    _, q = begin(browser())
    r = browser().get("/api/auth/google/callback", params={"code": google.sign_code(q, "asha"), "state": q["state"]})
    assert r.headers["location"].endswith("error=failed")
    assert count(database_url, "users") == 0


def test_unverified_email_is_not_kept_and_email_never_links_accounts(sign_in, google, database_url):
    google.claims_override = {"email_verified": False}
    assert sign_in("asha", signed_up=False).get("/api/account").json()["user"]["email"] is None
    google.claims_override = {"email": "asha@example.com"}
    sign_in("other", signed_up=False)
    assert count(database_url, "users") == 2


@pytest.mark.parametrize("origin", [None, "https://evil.example"])
def test_other_websites_cannot_make_changes(sign_in, origin):
    c = sign_in("asha")
    del c.headers["Origin"]
    h = {"Origin": origin} if origin else {}
    assert c.request("DELETE", "/api/account", headers=h).status_code == 403
    assert c.post("/api/account/profiles", json={"profile": profile(relation="father")}, headers=h).status_code == 403
    assert c.get("/api/account").status_code == 200


def test_missing_google_keys_say_unavailable(browser, monkeypatch):
    monkeypatch.delenv("GOOGLE_CLIENT_SECRET")
    assert browser().get("/api/auth/google/start").headers["location"] == BASE + "/sign-in?error=unavailable"


# ---- hidden options (P3-08) ----

def test_apple_reaches_apples_screen_when_keys_are_set(browser, monkeypatch):
    from cryptography.hazmat.primitives import serialization as s
    from cryptography.hazmat.primitives.asymmetric import ec

    from patri_engine.accounts import auth

    assert browser().get("/api/auth/apple/start").headers["location"].endswith("error=unavailable")
    pem = ec.generate_private_key(ec.SECP256R1()).private_bytes(s.Encoding.PEM, s.PrivateFormat.PKCS8, s.NoEncryption()).decode()
    for k, v in {"APPLE_CLIENT_ID": "in.patri.web", "APPLE_TEAM_ID": "T", "APPLE_KEY_ID": "K", "APPLE_PRIVATE_KEY": pem}.items():
        monkeypatch.setenv(k, v)
    monkeypatch.setattr(auth, "_discover", lambda _: {"authorization_endpoint": "https://appleid.apple.com/auth/authorize"})
    r = browser().get("/api/auth/apple/start")
    assert r.headers["location"].startswith("https://appleid.apple.com/auth/authorize?")
    assert "response_mode=form_post" in r.headers["location"] and "SameSite=none" in r.headers["set-cookie"]
    back = browser().post("/api/auth/apple/callback", data={"error": "user_cancelled_authorize"}, headers={"Origin": "https://appleid.apple.com"})
    assert back.headers["location"].endswith("error=cancelled")


def test_phone_codes(browser, monkeypatch, clock, caplog):
    from patri_engine.accounts import auth

    c = browser()
    body = {"mobile": "98765 43210"}
    clock("2026-12-15T10:00:00")
    assert c.post("/api/auth/phone/start", json=body).status_code == 503  # no SMS sender on a public address
    monkeypatch.setattr(auth, "phone_available", lambda: True)
    assert c.post("/api/auth/phone/start", json={"mobile": "12345"}).status_code == 422
    assert c.post("/api/auth/phone/start", json=body).status_code == 204
    code = caplog.messages[-1][-6:]
    wrong = "000000" if code != "000000" else "111111"
    for _ in range(5):
        assert c.post("/api/auth/phone/verify", json={**body, "code": wrong}).status_code == 401
    assert c.post("/api/auth/phone/verify", json={**body, "code": code}).status_code == 401  # tries used up
    assert c.post("/api/auth/phone/start", json=body).status_code == 204
    code = caplog.messages[-1][-6:]
    clock("2026-12-15T10:06:00")
    assert c.post("/api/auth/phone/verify", json={**body, "code": code}).status_code == 401  # expired
    assert c.post("/api/auth/phone/start", json=body).status_code == 204
    code = caplog.messages[-1][-6:]
    assert c.post("/api/auth/phone/verify", json={**body, "code": code}).status_code == 204
    assert c.get("/api/account").json()["user"]["mobile"] == "+919876543210"
    assert c.post("/api/auth/phone/verify", json={**body, "code": code}).status_code == 401  # once only
    assert c.post("/api/auth/phone/start", json=body).status_code == 429  # fourth in an hour
