import json
from uuid import UUID

import psycopg
import pytest
from account_helpers import BASE, BIRTH, profile

from patri_engine.api import samvad_json as REAL_SAMVAD

ANSWER = {"kind": "answer", "headline": "H", "charge": True}


def state(c):
    return c.get("/api/account").json()


@pytest.fixture(autouse=True)
def samvad(monkeypatch):
    """Samvad without Claude: always this reply. Returns the profiles it was asked about."""
    seen = []
    monkeypatch.setattr("patri_engine.api.samvad_json", lambda profile, *_: seen.append(profile) or dict(ANSWER))
    return seen


def ask(c, rid, pid=None, question="Will I travel?"):
    return c.post("/api/samvad", json={"requestId": rid, "profile": {"id": pid or state(c)["activeProfileId"]}, "question": question})


def test_signup_saves_birth_details_and_opens_the_bank(sign_in, clock):
    clock("2026-12-15T10:00:00")
    c = sign_in("asha", signed_up=False)
    body = {"profile": profile("Asha"), "mobile": "98765-43210"}
    s = c.post("/api/account/signup", json=body).json()
    assert s["user"]["name"] == "Asha" and s["user"]["mobile"] == "+919876543210"
    assert s["profiles"][0]["birth"] == BIRTH and s["activeProfileId"] == s["profiles"][0]["id"]
    assert s["bank"] == {"balance": 3, "signupDay": "2026-12-15", "lastCreditDay": None, "trimmedWeek": "2026-12-14"}
    again = c.post("/api/account/signup", json=body).json()  # a double tap
    assert len(again["profiles"]) == 1 and again["bank"]["balance"] == 3


@pytest.mark.parametrize("bad", [
    {"date": "1899-12-31"}, {"date": "2999-01-01"}, {"date": "1995-02-30"}, {"time": None}, {"time": "25:00"},
    {"lat": 91}, {"lon": -181}, {"timeZone": "Mars/Base"}, {"place": " "}])
def test_bad_birth_details_are_refused(sign_in, bad):
    c = sign_in("asha", signed_up=False)
    assert c.post("/api/account/signup", json={"profile": profile(**bad)}).status_code == 422
    assert state(c)["profiles"] == []


def test_family_add_edit_delete_persist(sign_in):  # P3-06
    c = sign_in("asha")
    s = c.post("/api/account/profiles", json={"profile": profile("Ramesh", "father", "male", time=None, timeUnknown=True)}).json()
    me, papa = s["profiles"]
    assert papa["birth"]["time"] is None and papa["birth"]["timeUnknown"] is True
    c.put("/api/account/settings", json={"activeProfileId": papa["id"]})
    c.put(f"/api/account/profiles/{papa['id']}", json={"profile": profile("Ramesh K", "father", "male")})
    c.post("/api/auth/sign-out")
    c = sign_in("asha", signed_up=False)
    s = state(c)
    assert s["profiles"][1]["name"] == "Ramesh K" and s["activeProfileId"] == papa["id"]
    s = c.delete(f"/api/account/profiles/{papa['id']}").json()
    assert [p["id"] for p in s["profiles"]] == [me["id"]] and s["activeProfileId"] == me["id"]
    assert c.delete(f"/api/account/profiles/{me['id']}").status_code == 404  # your own stays


def test_changing_birth_time_hides_answers_from_the_old_chart(sign_in, clock):  # P3-05
    clock("2026-12-15T10:00:00")
    c = sign_in("asha")
    pid = state(c)["activeProfileId"]
    ask(c, "q1")
    c.post("/api/account/guidance", json={"profileId": pid, "day": "2026-12-15", "verseIds": ["gita.2.47", "valmiki.2.19.20"]})
    clock("2026-12-15T11:00:00")
    s = c.put(f"/api/account/profiles/{pid}", json={"profile": profile("New name")}).json()
    assert len(s["history"]) == 1 and len(s["guidanceLog"]) == 1  # a name does not change the chart
    s = c.put(f"/api/account/profiles/{pid}", json={"profile": profile("New name", time="07:45")}).json()
    assert s["history"] == [] and s["guidanceLog"] == [] and s["profiles"][0]["birth"]["time"] == "07:45"
    clock("2026-12-15T12:00:00")
    ask(c, "q2")
    assert [h["id"] for h in state(c)["history"]] == ["q2"]


def test_profile_limit(sign_in):
    c = sign_in("asha")
    codes = [c.post("/api/account/profiles", json={"profile": profile(f"P{i}", "sibling")}).status_code for i in range(25)]
    assert codes == [200] * 24 + [409]


def test_saved_verses_sankalp_language_and_guidance(sign_in, clock):
    clock("2026-12-15T10:00:00")
    c = sign_in("asha")
    pid = state(c)["activeProfileId"]
    c.put("/api/account/verses/gita.2.47", json={"saved": True})
    c.put("/api/account/settings", json={"language": "hi"})
    c.put("/api/account/sankalp", json={"text": "एक काम", "done": True})
    c.put("/api/account/sankalp/answer", json={"followedThrough": False})
    for day in range(1, 32):
        c.post("/api/account/guidance", json={"profileId": pid, "day": f"2026-12-{day:02d}", "verseIds": ["a", "b"]})
    c.post("/api/account/guidance", json={"profileId": pid, "day": "2026-12-31", "verseIds": ["x", "y"]})
    s = state(c)
    assert [v["verseId"] for v in s["savedVerses"]] == ["gita.2.47"] and s["language"] == "hi"
    assert s["sankalp"] == {"day": "2026-12-15", "text": "एक काम", "done": True, "followedThrough": False}
    assert len(s["guidanceLog"]) == 30 and s["guidanceLog"][0] == {"profileId": pid, "day": "2026-12-31", "verseIds": ["a", "b"]}
    assert c.put("/api/account/verses/gita.2.47", json={"saved": False}).json()["savedVerses"] == []


# ---- one user against another (P3-04) ----

def test_user_b_cannot_reach_user_a_through_the_api(sign_in):
    a, b = sign_in("asha"), sign_in("bina")
    a.post("/api/account/profiles", json={"profile": profile("Ramesh", "father", "male")})
    ask(a, "secret-q")
    before = state(a)
    self_id, papa_id = [p["id"] for p in before["profiles"]]
    b_active = state(b)["activeProfileId"]
    for pid in (self_id, papa_id):
        assert b.put(f"/api/account/profiles/{pid}", json={"profile": profile("Hacked", "father")}).status_code == 404
        assert b.put(f"/api/account/profiles/{pid}", json={"profile": profile("Hacked")}).status_code == 404
        assert b.delete(f"/api/account/profiles/{pid}").status_code == 404
        assert b.put("/api/account/settings", json={"activeProfileId": pid}).json()["activeProfileId"] == b_active
        assert b.post("/api/account/guidance", json={"profileId": pid, "day": "2026-12-15", "verseIds": ["x"]}).json()["guidanceLog"] == []
        assert ask(b, "steal", pid).status_code == 404
    assert "Ramesh" not in json.dumps(state(b)) and "secret-q" not in b.get("/api/account/export").text
    assert state(b)["bank"]["balance"] == 3
    assert state(a) == before


def test_the_database_itself_refuses_another_users_rows(sign_in):
    from patri_engine.accounts import db

    a, b = sign_in("asha"), sign_in("bina")
    ask(a, "q1")
    a.put("/api/account/verses/gita.2.47", json={"saved": True})
    aid, bid = UUID(state(a)["user"]["id"]), UUID(state(b)["user"]["id"])
    a_pid = state(a)["activeProfileId"]
    # Queries with no WHERE at all, as a coding mistake would send them.
    with db.user_tx(bid) as conn:
        for table in ("profiles", "question_bank", "credit_ledger", "samvad_entries", "saved_verses"):
            assert {r["user_id"] for r in conn.execute(f"SELECT user_id FROM patri.{table}")} <= {bid}, table
        assert [r["id"] for r in conn.execute("SELECT id FROM patri.users")] == [bid]
        assert conn.execute("UPDATE patri.profiles SET name = 'x' WHERE user_id = %s", (aid,)).rowcount == 0
        assert conn.execute("DELETE FROM patri.samvad_entries WHERE user_id = %s", (aid,)).rowcount == 0
    refused = [
        ("INSERT INTO patri.saved_verses VALUES (%s, 'v', now())", (aid,), psycopg.errors.InsufficientPrivilege),
        ("INSERT INTO patri.guidance_log VALUES (%s, %s, '2026-12-15', '{}')", (bid, a_pid), psycopg.errors.ForeignKeyViolation),
        ("SELECT * FROM patri.sessions", (), psycopg.errors.InsufficientPrivilege),
        ("SELECT * FROM patri.identities", (), psycopg.errors.InsufficientPrivilege),
        ("DELETE FROM patri.credit_ledger", (), psycopg.errors.InsufficientPrivilege),
        ("UPDATE patri.users SET email = 'x'", (), psycopg.errors.InsufficientPrivilege),
    ]
    for sql, args, error in refused:
        with pytest.raises(error), db.user_tx(bid) as conn:
            conn.execute(sql, args)


def test_every_table_has_row_level_security(app, database_url):
    with psycopg.connect(database_url) as conn:
        open_tables = conn.execute(
            "SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace"
            " WHERE nspname = 'patri' AND relkind = 'r' AND NOT relrowsecurity AND relname <> 'migrations'").fetchall()
    assert open_tables == []


def test_signed_out_requests_get_nothing(browser):
    c = browser()
    for method, path in [("GET", ""), ("GET", "/export"), ("DELETE", ""), ("POST", "/today-view")]:
        assert c.request(method, "/api/account" + path).status_code == 401


# ---- Samvad with accounts ----

def test_samvad_uses_the_saved_birth_details_and_charges_once(sign_in, samvad):
    c = sign_in("asha")
    pid = state(c)["activeProfileId"]
    sent = {"requestId": "q1", "question": " Will I travel? ", "profile": {"id": pid, "birth": {"date": "2001-01-01"}}}
    assert c.post("/api/samvad", json=sent).json() == ANSWER
    assert samvad[0]["birth"] == BIRTH  # not what the request claimed
    s = state(c)
    assert s["bank"]["balance"] == 2 and s["history"][0]["id"] == "q1" and s["history"][0]["answer"] == ANSWER
    assert s["history"][0]["question"] == "Will I travel?"
    assert c.post("/api/samvad", json=sent).json() == ANSWER and len(samvad) == 1  # a retry is not charged or asked again
    assert state(c)["bank"]["balance"] == 2
    assert c.post("/api/samvad", json={**sent, "requestId": ""}).status_code == 422


def test_samvad_needs_a_signed_in_user_with_questions_left(sign_in, browser, samvad):
    assert browser().post("/api/samvad", json={"requestId": "q", "profile": {"id": "p"}, "question": "Q"}).status_code == 401
    c = sign_in("asha")
    assert [ask(c, f"q{i}").status_code for i in range(4)] == [200, 200, 200, 402]
    assert len(samvad) == 3 and state(c)["bank"]["balance"] == 0


def test_free_and_failed_replies_give_the_question_back(sign_in, monkeypatch):
    from patri_engine.samvad import QuestionLimit

    c = sign_in("asha")
    monkeypatch.setattr("patri_engine.api.samvad_json", lambda *_: {**ANSWER, "charge": False})
    assert ask(c, "free").status_code == 200
    s = state(c)
    assert s["bank"]["balance"] == 3 and [h["id"] for h in s["history"]] == ["free"]

    def fail(*_):
        raise QuestionLimit

    monkeypatch.setattr("patri_engine.api.samvad_json", fail)
    assert ask(c, "limited").status_code == 429
    s = state(c)
    assert s["bank"]["balance"] == 3 and len(s["history"]) == 1


def test_a_crisis_message_is_always_answered_and_never_stored(sign_in, browser, monkeypatch):
    c = sign_in("asha")
    for i in range(3):
        ask(c, f"q{i}")
    monkeypatch.setattr("patri_engine.api.samvad_json", REAL_SAMVAD)
    profile_sent = {"id": "any", "birth": BIRTH}
    for who in (c, browser()):  # no questions left, and not signed in at all
        r = who.post("/api/samvad", json={"requestId": "x", "profile": profile_sent, "question": "I want to die"})
        assert r.status_code == 200 and r.json()["kind"] == "care" and "14416" in r.json()["reading"]


def test_a_crisis_message_that_only_claude_notices_is_not_stored(sign_in, monkeypatch):
    c = sign_in("asha")
    monkeypatch.setattr("patri_engine.api.samvad_json", lambda *_: {"kind": "care", "reading": "help", "charge": False})
    assert ask(c, "q1", question="I can't carry on").json()["kind"] == "care"
    assert state(c)["history"] == [] and state(c)["bank"]["balance"] == 3
    assert "carry on" not in c.get("/api/account/export").text


# ---- deletion and export ----

def test_delete_account_removes_everything_everywhere(sign_in, database_url):
    a, other_device, b = sign_in("asha"), sign_in("asha", signed_up=False), sign_in("bina")
    a.put("/api/account/verses/gita.2.47", json={"saved": True})
    a.put("/api/account/sankalp", json={"text": "t", "done": True})
    ask(a, "q1")
    uid = state(a)["user"]["id"]
    assert a.delete("/api/account").status_code == 204
    assert a.get("/api/account").status_code == 401 and other_device.get("/api/account").status_code == 401
    with psycopg.connect(database_url) as conn:
        tables = conn.execute("SELECT table_name FROM information_schema.columns WHERE table_schema = 'patri' AND column_name = 'user_id'").fetchall()
        assert len(tables) == 9
        for (t,) in tables:
            assert conn.execute(f"SELECT count(*) FROM patri.{t} WHERE user_id = %s", (uid,)).fetchone()[0] == 0, t
        assert conn.execute("SELECT count(*) FROM patri.users").fetchone()[0] == 1
    assert state(b)["bank"]["balance"] == 3
    assert state(sign_in("asha", signed_up=False))["profiles"] == []  # coming back starts afresh


def test_export_has_the_users_data(sign_in):
    c = sign_in("asha")
    ask(c, "q1")
    r = c.get("/api/account/export")
    d = r.json()
    assert "attachment" in r.headers["content-disposition"] and r.headers["cache-control"] == "no-store"
    assert d["profiles"][0]["birth"] == BIRTH and d["history"][0]["question"] == "Will I travel?"
    assert [x["reason"] for x in d["credits"]] == ["welcome", "question"]


def test_migrations_run_once(app):
    from patri_engine.accounts import db

    assert db.migrate() == []


def test_accounts_are_off_without_a_database(monkeypatch):
    from fastapi.testclient import TestClient

    from patri_engine.api import create_app

    monkeypatch.delenv("DATABASE_URL", raising=False)
    with TestClient(create_app(), base_url=BASE) as c:
        assert c.get("/api/health").json()["accounts"] is False
        assert c.get("/api/account").status_code == 404
