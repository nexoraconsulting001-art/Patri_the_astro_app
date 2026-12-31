"""AI layer with recorded/fake responses: no API key or network needed."""

import json
from datetime import date, datetime, time, timezone
from types import SimpleNamespace

import anthropic
import httpx2
import pytest

from patri_engine import BirthInput, compute_kundli
from patri_engine.ai import SYSTEM_PROMPT, Sentence, ask, build_request, check, template_answer
from patri_engine.facts import all_facts
from patri_engine.rules import match

QUESTION = "How does my career look this year?"


@pytest.fixture(scope="module")
def chart():
    k = compute_kundli(BirthInput(date(1990, 5, 17), time(10, 0), "Asia/Kolkata", 28.61, 77.21))
    facts = all_facts(k, datetime(2026, 12, 23, 6, 0, tzinfo=timezone.utc))
    return facts, match(facts.keys())


class FakeClient:
    def __init__(self, sentences=None, stop="end_turn", raises=None):
        self.calls = []
        self._sentences, self._stop, self._raises = sentences, stop, raises
        self.beta = SimpleNamespace(messages=SimpleNamespace(create=self._create))

    def _create(self, **kw):
        self.calls.append(kw)
        if self._raises:
            raise self._raises
        body = json.dumps({"sentences": self._sentences or []})
        return SimpleNamespace(stop_reason=self._stop, model=kw["model"],
                               content=[SimpleNamespace(type="text", text=body)])


def _good():
    return [
        {"text": "You are in the Jupiter mahadasha, a period of growth through wisdom and teachers.",
         "cites": ["dasha.maha=jupiter", "dasha.maha.jupiter"]},
        {"text": "Venus sits in house 9, linking comfort and harmony with dharma and fortune.",
         "cites": ["natal.venus.house=9", "natal.venus.house9"]},
    ]


def test_grounded_answer_is_accepted(chart):
    facts, rules = chart
    ans = ask(QUESTION, facts, rules, client=FakeClient(_good()))
    assert ans.source == "ai", ans.problems
    assert "Jupiter mahadasha" in ans.text


@pytest.mark.parametrize("bad, why", [
    ({"text": "Jupiter is strong in your 10th house.", "cites": ["natal.venus.house=9"]}, "names jupiter"),
    ({"text": "Venus sits in house 4.", "cites": ["natal.venus.house=9"]}, "house 4"),
    ({"text": "A great rise comes in 2031.", "cites": ["dasha.maha=jupiter"]}, "year 2031"),
    ({"text": "Venus is in Leo.", "cites": ["natal.venus.house=9"]}, "sign leo"),
    ({"text": "Your Rohini Moon gives calm.", "cites": ["natal.venus.house=9"]}, "rohini"),
    ({"text": "Success will definitely come.", "cites": ["dasha.maha=jupiter"]}, "banned"),
    ({"text": "Things go well.", "cites": ["natal.made.up"]}, "unknown ids"),
    ({"text": "Things go well.", "cites": []}, "cites nothing"),
])
def test_checker_rejects_ungrounded_or_unsafe(chart, bad, why):
    facts, rules = chart
    ans = ask(QUESTION, facts, rules, client=FakeClient(_good() + [bad]))
    assert ans.source == "template" and ans.reason == "checker"
    assert any(why in p for p in ans.problems), ans.problems


@pytest.mark.parametrize("client, reason", [
    (FakeClient(_good(), stop="refusal"), "stop_refusal"),
    (FakeClient(_good(), stop="max_tokens"), "stop_max_tokens"),
    (FakeClient(raises=anthropic.APIConnectionError(request=httpx2.Request("POST", "https://api.anthropic.com"))), "connection_error"),
])
def test_failures_fall_back_to_template(chart, client, reason):
    facts, rules = chart
    ans = ask(QUESTION, facts, rules, client=client)
    assert ans.source == "template" and ans.reason == reason
    assert not check(ans.sentences, facts, rules)


def test_no_key_means_template(chart, monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    facts, rules = chart
    ans = ask(QUESTION, facts, rules)
    assert ans.source == "template" and ans.reason == "no_api_key"


def test_template_answer_always_passes_checker(chart):
    facts, rules = chart
    ans = template_answer(rules, "test")
    assert ans.sentences and not check(ans.sentences, facts, rules)
    assert ans.sentences[0].cites[0].startswith("dasha.")


def test_request_shape(chart, monkeypatch):
    monkeypatch.setenv("PATRI_LLM_MODEL", "claude-sonnet-5-6")
    facts, rules = chart
    req = build_request(QUESTION, facts, rules)
    assert req["model"] == "claude-sonnet-5-6"
    assert req["output_config"]["effort"] == "medium"
    assert req["output_config"]["format"]["type"] == "json_schema"
    assert req["fallbacks"] == "default"
    # System prompt holds no chart data, so it stays identical (cacheable) for every user.
    assert req["system"][0]["text"] == SYSTEM_PROMPT
    payload = json.loads(req["messages"][0]["content"])
    assert payload["question"] == QUESTION
    assert {f["id"] for f in payload["facts"]} == set(facts)
    assert "thinking" not in req and "temperature" not in req


def test_checker_accepts_ordinal_houses(chart):
    facts, rules = chart
    s = [Sentence("Venus in the 9th house supports dharma.", ("natal.venus.house=9",))]
    assert not check(s, facts, rules)
