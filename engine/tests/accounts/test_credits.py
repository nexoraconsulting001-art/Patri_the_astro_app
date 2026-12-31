from concurrent.futures import ThreadPoolExecutor
from uuid import UUID

import pytest

from patri_engine.accounts import AlreadyAsked, NoQuestionsLeft, charge_question, db


def balance(c):
    return c.get("/api/account").json()["bank"]["balance"]


def view(c):
    return c.post("/api/account/today-view").json()


def ids(c):
    s = c.get("/api/account").json()
    return UUID(s["user"]["id"]), s["activeProfileId"]


def set_balance(user_id, n):
    with db.system_tx() as conn:
        conn.execute("UPDATE patri.question_bank SET balance = %s WHERE user_id = %s", (n, user_id))


def ledger(user_id):
    with db.system_tx() as conn:
        return [(r["reason"], r["delta"], r["balance_after"]) for r in
                conn.execute("SELECT * FROM patri.credit_ledger WHERE user_id = %s ORDER BY id", (user_id,))]


def test_one_credit_per_india_day_by_the_server_clock(sign_in, clock):  # P6-03, P6-04
    clock("2026-12-15T10:00:00")
    c = sign_in("asha")
    assert view(c)["lastTodayNotice"] == "signupDay" and balance(c) == 3
    clock("2026-12-16T23:59:00")
    assert view(c)["lastTodayNotice"] == "credited"
    assert view(c)["lastTodayNotice"] == "already" and balance(c) == 4
    clock("2026-12-17T00:01:00")
    assert view(c)["lastTodayNotice"] == "credited" and balance(c) == 5
    clock("2026-12-16T12:00:00")  # the server clock set back does not pay again
    assert view(c)["lastTodayNotice"] == "already" and balance(c) == 5


def test_views_at_the_same_moment_credit_once(sign_in, clock):
    clock("2026-12-15T10:00:00")
    c = sign_in("asha")
    clock("2026-12-16T10:00:00")
    with ThreadPoolExecutor(8) as pool:
        notices = [r["lastTodayNotice"] for r in pool.map(lambda _: view(c), range(8))]
    assert notices.count("credited") == 1 and balance(c) == 4


@pytest.mark.parametrize("before, after", [(10, 3), (3, 3), (1, 1), (0, 0)])
def test_monday_trim(sign_in, clock, before, after):  # P6-05
    clock("2026-12-15T10:00:00")
    c = sign_in("asha")
    uid, _ = ids(c)
    set_balance(uid, before)
    clock("2026-12-20T23:59:59")
    assert balance(c) == before
    clock("2026-12-21T00:00:00")
    assert balance(c) == after and balance(c) == after
    assert [x for x in ledger(uid) if x[0] == "trim"] == ([("trim", 3 - before, 3)] if before > 3 else [])


def test_monday_view_trims_first_and_a_full_week_reaches_ten(sign_in, clock):
    clock("2026-12-15T10:00:00")
    c = sign_in("asha")
    for day in range(16, 21):
        clock(f"2026-12-{day}T09:00:00")
        view(c)
    assert balance(c) == 8
    for day in range(21, 28):
        clock(f"2026-12-{day}T09:00:00")
        view(c)
        assert balance(c) == day - 17
    assert balance(c) == 10


def test_sunday_signup_keeps_three(sign_in, clock):  # P6-06
    clock("2026-12-20T18:00:00")
    c = sign_in("asha")
    assert balance(c) == 3
    clock("2026-12-21T00:00:00")
    assert balance(c) == 3


def test_two_questions_at_once_with_one_left(sign_in):  # P6-02
    c = sign_in("asha")
    uid, pid = ids(c)
    set_balance(uid, 1)

    def go(i):
        try:
            with charge_question(uid, f"q{i}") as charge:
                charge.save(pid, "Q", {})
            return True
        except NoQuestionsLeft:
            return False

    with ThreadPoolExecutor(8) as pool:
        assert sum(pool.map(go, range(8))) == 1
    assert balance(c) == 0 and len(c.get("/api/account").json()["history"]) == 1


def test_a_failed_answer_is_refunded_and_the_ledger_shows_it(sign_in):  # P6-07
    c = sign_in("asha")
    uid, pid = ids(c)
    with pytest.raises(RuntimeError), charge_question(uid, "q1"):
        assert balance(c) == 2
        raise RuntimeError("the model failed")
    with charge_question(uid, "q2"):
        pass  # ended without an answer
    assert balance(c) == 3
    assert ledger(uid) == [("welcome", 3, 3), ("question", -1, 2), ("refund", 1, 3), ("question", -1, 2), ("refund", 1, 3)]


def test_the_same_request_twice_is_charged_once(sign_in):
    c = sign_in("asha")
    uid, pid = ids(c)
    with charge_question(uid, "q1") as charge:
        charge.save(pid, "Q", {})
    with pytest.raises(AlreadyAsked), charge_question(uid, "q1"):
        pytest.fail("must not run again")
    assert balance(c) == 2


def test_a_question_lost_in_a_crash_comes_back_once(sign_in, clock):
    clock("2026-12-15T10:00:00")
    c = sign_in("asha")
    uid, pid = ids(c)
    with charge_question(uid, "answered") as charge:
        charge.save(pid, "Q", {})
    crashed = charge_question(uid, "crashed")
    crashed.__enter__()  # the server dies here: neither save nor refund runs
    clock("2026-12-15T10:09:00")
    assert balance(c) == 1
    clock("2026-12-15T10:11:00")
    assert balance(c) == 2 and balance(c) == 2
    crashed.__exit__(None, None, None)  # a slow request that ends after all is not refunded twice
    assert balance(c) == 2


def test_deleting_a_family_profile_does_not_refund_its_questions(sign_in, clock):
    from account_helpers import profile

    clock("2026-12-15T10:00:00")
    c = sign_in("asha")
    uid, _ = ids(c)
    papa = c.post("/api/account/profiles", json={"profile": profile("R", "father", "male")}).json()["profiles"][1]["id"]
    with charge_question(uid, "q1") as charge:
        charge.save(papa, "Q", {})
    c.delete(f"/api/account/profiles/{papa}")
    clock("2026-12-15T12:00:00")
    assert balance(c) == 2
