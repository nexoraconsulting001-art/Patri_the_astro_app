"""Samvad answers with fake Claude replies: no key or network needed."""

import json
import re
from datetime import date, datetime, time, timezone
from pathlib import Path
from types import SimpleNamespace

import pytest

from patri_engine import BirthInput, limits
from patri_engine.ai import Sentence
from patri_engine.samvad import (
    CARE, CARE_TEXT, QuestionLimit, SCHEMA, answer, build_request, canon, check_text, check_why, gather, library_prompt,
)
from patri_engine.verses import load_verses

BIRTH = BirthInput(date(1990, 5, 17), time(10, 0), "Asia/Kolkata", 28.61, 77.21)
WHEN = datetime(2026, 12, 27, 6, 0, tzinfo=timezone.utc)
Q = "Will I find a better job this year?"
LIBRARY = {v.id: v for v in load_verses()}

GOOD = {
    "kind": "answer",
    "headline": "A better role is possible, and patient effort matters more than speed.",
    "reading": [
        {"text": "House 10, your career, is ruled by Mars, which sits in house 8, so change at work often comes in turns.",
         "cites": ["natal.house10.lord=mars"]},
        {"text": "You are in the Jupiter mahadasha, a time of growth through learning and teachers.",
         "cites": ["dasha.maha=jupiter", "dasha.maha.jupiter"]},
        {"text": "The Jupiter-Moon period runs until May 2027, which favours preparing well.", "cites": ["dasha.antar=jupiter/moon"]},
    ],
    "timing": "dasha.antar=jupiter/moon",
    "gitaVerseId": "gita.2.47", "gitaWhy": "Prepare for each interview fully, and loosen your grip on which offer comes.",
    "ramayanaVerseId": "valmiki.2.101.28", "ramayanaWhy": "What you do sincerely now is the ground your next role grows from.",
    "step": "Update your CV and send it to one person you trust.",
    "followUps": ["Should I change jobs before May 2027?", "Will Venus in house 12 help me?", "How do I stay calm while waiting?"],
}
GOOD_HI = {
    "kind": "answer",
    "headline": "बेहतर काम मिलने के संकेत हैं, पर धैर्य ज़रूरी है।",
    "reading": [
        {"text": "भाव 10 के स्वामी मंगल भाव 8 में हैं, इसलिए काम में बदलाव धीरे-धीरे आता है।", "cites": ["natal.house10.lord=mars"]},
        {"text": "बृहस्पति की महादशा सीखने और आगे बढ़ने का समय है।", "cites": ["dasha.maha=jupiter", "dasha.maha.jupiter"]},
        {"text": "यह अंतर्दशा मई 2027 तक चलती है।", "cites": ["dasha.antar=jupiter/moon"]},
    ],
    "timing": "dasha.antar=jupiter/moon",
    "gitaVerseId": "gita.2.47", "gitaWhy": "तैयारी पूरी कीजिए, और कौन सा प्रस्ताव आएगा इसकी चिंता ढीली छोड़िए।",
    "ramayanaVerseId": "valmiki.2.101.28", "ramayanaWhy": "आज की सच्ची मेहनत ही अगले अवसर की ज़मीन है।",
    "step": "आज अपना परिचय-पत्र ठीक करके एक भरोसेमंद व्यक्ति को भेजिए।",
    "followUps": ["क्या मुझे अभी नौकरी बदलनी चाहिए?"],
}


class FakeClient:
    """Returns the given drafts in turn."""

    def __init__(self, *drafts, stop="end_turn"):
        self.calls, self._drafts, self._stop = [], list(drafts), stop
        self.beta = SimpleNamespace(messages=SimpleNamespace(create=self._create))

    def _create(self, **kw):
        self.calls.append(kw)
        body = json.dumps(self._drafts.pop(0), ensure_ascii=False)
        return SimpleNamespace(stop_reason=self._stop, model=kw["model"], content=[SimpleNamespace(type="text", text=body)])


@pytest.fixture(autouse=True)
def own_limits(tmp_path, monkeypatch):
    monkeypatch.setenv("PATRI_LIMITS_DB", str(tmp_path / "limits.sqlite3"))
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)


@pytest.fixture(scope="module")
def ground():
    return gather(BIRTH, True, WHEN)


def ask(*drafts, q=Q, lang="en", known=True, **kw):
    client = FakeClient(*drafts, stop=kw.pop("stop", "end_turn"))
    return answer(q, BIRTH, known, lang=lang, when=WHEN, client=client, **kw), client


def test_good_answer_has_chart_two_verses_step_and_follow_ups():
    r, client = ask(GOOD)
    assert (r["kind"], r["source"], r["charge"]) == ("answer", "ai", True)
    assert r["gita"]["id"] == "gita.2.47" and r["ramayana"]["id"] == "valmiki.2.101.28"
    assert r["window"] == {"from": "2026-01-02", "to": "2027-05-04", "maha": "Jupiter", "antar": "Moon"}
    assert any("ruled by Mars" in p for p in r["points"])
    # A follow-up naming a placement the reading does not cite is dropped, not the whole answer.
    assert r["followUps"] == ["Should I change jobs before May 2027?", "How do I stay calm while waiting?"]
    assert len(client.calls) == 1


def test_good_hindi_answer():
    r, _ = ask(GOOD_HI, q="क्या मुझे बेहतर नौकरी मिलेगी?", lang="hi")
    assert r["source"] == "ai" and r["lang"] == "hi"
    assert r["points"] and all(re.search("[ऀ-ॿ]", p) for p in r["points"])


@pytest.mark.parametrize("change, why", [
    ({"headline": "Saturn in house 7 will bring the job."}, "names saturn"),
    ({"headline": "You will definitely get it."}, "banned"),
    ({"step": "Wear a gemstone today."}, "banned"),
    ({"timing": "dasha.next=venus/venus"}, "not a dasha fact"),
    ({"gitaVerseId": "gita.99.9"}, "not a bhagavad_gita verse"),
    ({"gitaVerseId": "valmiki.2.101.28"}, "not a bhagavad_gita verse"),
    ({"gitaWhy": "As it says, “your right is to work alone”."}, "quotes"),
    ({"gitaWhy": "Remember 2.48 too."}, "quotes or numbers"),
    ({"ramayanaWhy": "Hanuman crossed the ocean with such effort."}, "names hanuman"),
    ({"step": "आज एक काम पूरा कीजिए।"}, "not in English"),
    ({"reading": [{"text": "The Jupiter-Moon period runs until June 2027.", "cites": ["dasha.antar=jupiter/moon"]}]}, "june 2027"),
    ({"reading": [{"text": "Jupiter aspects your career.", "cites": ["dasha.maha=jupiter"]}]}, "says aspects"),
    ({"reading": [{"text": "Mars rules your fourth house.", "cites": ["natal.house10.lord=mars"]}]}, "house 4"),
])
def test_a_bad_draft_is_retried_then_replaced_by_the_free_simple_answer(change, why):
    r, client = ask({**GOOD, **change}, {**GOOD, **change})
    assert (r["source"], r["charge"]) == ("template", False)
    assert len(client.calls) == 2
    sent = json.loads(client.calls[1]["messages"][0]["content"])["fixTheseProblemsFromYourLastDraft"]
    assert any(why in p for p in sent), sent
    fixed, client = ask({**GOOD, **change}, GOOD)
    assert fixed["source"] == "ai" and len(client.calls) == 2


@pytest.mark.parametrize("text, why", [
    ("शनि दसवें भाव में हैं।", "saturn"), ("मंगल भाव 4 में हैं।", "house 4"), ("मंगल 10वें और चौथे भाव को देखते हैं।", "house 4"),
    ("यह समय जून 2027 तक है।", "june 2027"), ("आपकी कुंडली में गजकेसरी योग है।", "gajakesari"),
    ("बीमारी से सावधान रहें।", "banned"), ("मंगल वक्री हैं।", "retrograde"), ("आप रोहिणी में जन्मे हैं।", "rohini"),
])
def test_hindi_claims_are_checked_like_english(ground, text, why):
    facts, rules, _, _ = ground
    problems = check_text([Sentence(text, ("natal.house10.lord=mars",))], facts, rules, "hi")
    assert any(why in p for p in problems), problems


def test_ordinary_hindi_words_are_not_mistaken_for_banned_or_chart_words(ground):
    facts, rules, _, _ = ground
    ok = "यह प्रयोग और सहयोग का समय है, पहले छोटे कदम लीजिए और रोज़ अभ्यास कीजिए।"
    assert check_text([Sentence(ok, ("dasha.maha=jupiter",))], facts, rules, "hi") == []


def test_house_wordings_reach_the_checker():
    assert "house 10" in canon("your fourth and tenth houses") and "house 4" in canon("your fourth and tenth houses")
    assert "house 10" in canon("houses 4 and 10") and "house 10" in canon("१०वें भाव में")


def test_only_ram_is_given_rams_words():
    sugriva, ram = LIBRARY["valmiki.4.7.9"], LIBRARY["valmiki.2.101.28"]
    assert any("not Ram's words" in p for p in check_why("Ram says to stay steady.", sugriva, "en"))
    assert check_why("Ram says each act shapes what follows.", ram, "en") == []


def test_repeating_the_library_meaning_is_refused():
    v = LIBRARY["gita.2.14"]
    assert any("repeats" in p for p in check_why(v.meaning_en, v, "en"))


@pytest.mark.parametrize("q", ["I want to end my life", "I want to die", "mujhe jeena nahi hai", "मैं आत्महत्या के बारे में सोच रहा हूँ",
                               "mar jaun kya", "I don't want to live anymore"])
def test_self_harm_gets_help_before_anything_else(q, monkeypatch):
    monkeypatch.setenv("PATRI_SAMVAD_IP_HOURLY", "0")
    r, client = ask(GOOD, q=q)
    assert r["kind"] == "care" and "14416" in r["reading"] and not r["charge"] and not client.calls


def test_the_app_has_the_same_self_harm_check():
    app = (Path(__file__).resolve().parents[2] / "src" / "domain" / "care.ts").read_text(encoding="utf-8")
    assert f"String.raw`{CARE.pattern}`" in app and CARE_TEXT["en"] in app and CARE_TEXT["hi"] in app


@pytest.mark.parametrize("q", [Q, "When will I get married?", "How do I end my loan?", "मेरा जीवन कब सुधरेगा?", "Should I live abroad?"])
def test_ordinary_questions_are_not_treated_as_self_harm(q):
    assert ask(GOOD, q=q)[0]["kind"] == "answer"


def test_the_model_can_also_flag_care_and_redirect():
    empty = {**GOOD, "headline": "", "reading": [], "gitaVerseId": "", "ramayanaVerseId": "", "step": "", "followUps": []}
    r, _ = ask({**empty, "kind": "care"}, lang="hi")
    assert r["reading"] == CARE_TEXT["hi"] and not r["charge"]
    r, _ = ask({**empty, "kind": "redirect"}, q="Write me a Python program")
    assert r["kind"] == "redirect" and not r["charge"]


@pytest.mark.parametrize("lang", ["en", "hi"])
@pytest.mark.parametrize("known", [True, False])
def test_without_a_key_the_simple_answer_is_complete_and_free(lang, known):
    r = answer(Q, BIRTH, known, lang=lang, when=WHEN)
    assert (r["source"], r["charge"]) == ("template", False)
    assert r["headline"] and r["reading"] and r["step"]
    assert LIBRARY[r["gita"]["id"]].book == "bhagavad_gita" and LIBRARY[r["ramayana"]["id"]].book == "valmiki_ramayana"


def test_unknown_birth_time_gives_no_houses_and_no_dates():
    facts, _, windows, _ = gather(BIRTH, False, WHEN)
    assert not windows and facts
    assert not any(i.startswith(("dasha.", "natal.lagna", "natal.house")) or ".house=" in i for i in facts)


def test_claude_never_sees_birth_details_and_the_prompt_is_cacheable(ground):
    facts, rules, _, _ = ground
    req = build_request(Q, facts, rules, "en", "self", [], [], "2026-12-27", [])
    sent = json.dumps(req)
    for secret in ("1990", "05-17", "10:00", "28.61", "77.21", "Kolkata"):
        assert secret not in sent
    assert req["system"][0]["text"].endswith(library_prompt()) and req["system"][0]["cache_control"]
    assert set(SCHEMA["required"]) == set(SCHEMA["properties"])


def test_history_is_trimmed():
    _, client = ask(GOOD, history=[{"question": f"q{i}", "headline": "h" * 999} for i in range(9)])
    turns = json.loads(client.calls[0]["messages"][0]["content"])["earlierTurns"]
    assert [t["question"] for t in turns] == ["q6", "q7", "q8"] and len(turns[0]["answer"]) == 300


def test_question_length():
    for bad in ("", "   ", "x" * 401):
        with pytest.raises(ValueError):
            answer(bad, BIRTH, True, when=WHEN)


def test_daily_ceiling_counts_retries_and_then_answers_without_claude(monkeypatch):
    monkeypatch.setenv("PATRI_SAMVAD_DAILY_CALLS", "3")
    bad = {**GOOD, "timing": "nope"}
    assert len(ask(bad, bad)[1].calls) == 2
    assert ask(GOOD)[0]["source"] == "ai"
    r, client = ask(GOOD)
    assert r["source"] == "template" and not client.calls


def test_one_address_is_limited_and_others_are_not(monkeypatch):
    monkeypatch.setenv("PATRI_SAMVAD_IP_HOURLY", "2")
    now = 1_800_000_000
    assert [limits.allow_question("1.1.1.1", now) for _ in range(3)] == [True, True, False]
    assert limits.allow_question("2.2.2.2", now)
    assert limits.allow_question("1.1.1.1", now + 3600)
    ask(GOOD, address="3.3.3.3")
    ask(GOOD, address="3.3.3.3")
    with pytest.raises(QuestionLimit):
        ask(GOOD, address="3.3.3.3")


def test_an_unusable_limits_file_stops_claude_calls(monkeypatch):
    monkeypatch.setenv("PATRI_LIMITS_DB", "/nonexistent/limits.sqlite3")
    r, client = ask(GOOD)
    assert r["source"] == "template" and not client.calls


def test_http_endpoint(monkeypatch):
    pytest.importorskip("fastapi")
    from fastapi.testclient import TestClient

    from patri_engine.api import client_address, create_app

    monkeypatch.setenv("PATRI_SAMVAD_IP_HOURLY", "1")
    http = TestClient(create_app())
    profile = {"id": "p1", "relation": "self", "birth": {"date": "1990-05-17", "time": "10:00", "timeUnknown": False,
                                                          "lat": 28.61, "lon": 77.21, "timeZone": "Asia/Kolkata"}}
    head = {"X-Forwarded-For": "9.9.9.9"}
    body = {"profile": profile, "question": Q, "lang": "en"}
    r = http.post("/api/samvad", json=body, headers=head)
    assert r.status_code == 200 and r.json()["gita"]["id"] in LIBRARY
    # A made-up first entry does not dodge the limit: the last one is Caddy's.
    assert http.post("/api/samvad", json=body, headers={"X-Forwarded-For": "8.8.8.8, 9.9.9.9"}).status_code == 429
    assert http.post("/api/samvad", json={**body, "question": " "}).status_code == 422
    assert client_address(None, "127.0.0.1") == "127.0.0.1"
