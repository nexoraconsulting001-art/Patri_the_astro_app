"""Account tests need a real PostgreSQL: set TEST_DATABASE_URL to an empty,
throwaway database (its "patri" schema is dropped and rebuilt)."""

import os
from urllib.parse import parse_qs, urlsplit

import psycopg
import pytest
from account_helpers import BASE, ist, profile
from fake_oidc import CLIENT_ID, CLIENT_SECRET, FakeGoogle
from fastapi.testclient import TestClient

@pytest.fixture(scope="session")
def google():
    return FakeGoogle().start()


@pytest.fixture(scope="session")
def database_url():
    url = os.environ.get("TEST_DATABASE_URL")
    if not url:
        if os.environ.get("CI"):
            raise pytest.UsageError("CI must run the account tests: set TEST_DATABASE_URL")
        pytest.skip("TEST_DATABASE_URL is not set")
    return url


@pytest.fixture
def app(database_url, google, monkeypatch):
    for k, v in {"DATABASE_URL": database_url, "PATRI_BASE_URL": BASE, "GOOGLE_ISSUER": google.issuer,
                 "GOOGLE_CLIENT_ID": CLIENT_ID, "GOOGLE_CLIENT_SECRET": CLIENT_SECRET}.items():
        monkeypatch.setenv(k, v)
    google.claims_override, google.signing_key = {}, google.key
    with psycopg.connect(database_url, autocommit=True) as conn:
        conn.execute("DROP SCHEMA IF EXISTS patri CASCADE")
    from patri_engine.api import create_app

    app = create_app()
    with TestClient(app, base_url=BASE):  # runs the migrations, closes the pool at the end
        yield app


@pytest.fixture
def clock(monkeypatch):
    """Sets the server's clock: clock("2026-12-15T10:00:00") in India time."""
    from patri_engine.accounts import db

    def set_to(text: str) -> None:
        monkeypatch.setattr(db, "now", lambda: ist(text))

    return set_to


@pytest.fixture
def browser(app):
    """A new browser with its own cookies. Changes carry the site's Origin, as real browsers send."""
    return lambda: TestClient(app, base_url=BASE, headers={"Origin": BASE}, follow_redirects=False)


@pytest.fixture
def sign_in(browser, google):
    def go(login: str, signed_up: bool = True, client=None):
        c = client or browser()
        q = {k: v[0] for k, v in parse_qs(urlsplit(c.get("/api/auth/google/start").headers["location"]).query).items()}
        r = c.get("/api/auth/google/callback", params={"code": google.sign_code(q, login), "state": q["state"]})
        assert r.headers["location"] == BASE + "/", r.headers["location"]
        if signed_up:
            assert c.post("/api/account/signup", json={"profile": profile(login.title())}).status_code == 200
        return c

    return go
