"""Rules library: format, safety wording, coverage and matching on a real chart."""

import json
from datetime import date, datetime, time, timezone

import pytest

from patri_engine import BirthInput, compute_kundli
from patri_engine.facts import all_facts, natal_facts
from patri_engine.rules import BANNED, RULES_PATH, RuleError, load_rules, match, validate

GRAHAS = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu"]


def test_rules_load_and_count():
    rules = load_rules()
    assert len(rules) >= 250
    assert all(r.source for r in rules)


def test_no_banned_words_anywhere():
    for r in json.loads(RULES_PATH.read_text(encoding="utf-8")):
        for field in ("meaning_en", "guidance_en"):
            assert not BANNED.search(r[field]), (r["id"], field)


def test_validator_rejects_unsafe_or_incomplete_rules():
    ok = {"id": "x", "kind": "natal", "when": ["a"], "areas": ["self"], "polarity": "mixed",
          "meaning_en": "fine", "guidance_en": "fine", "source": "BPHS"}
    validate([ok])
    with pytest.raises(RuleError):
        validate([{**ok, "meaning_en": "This will definitely happen."}])
    with pytest.raises(RuleError):
        validate([{**ok, "guidance_en": "Risk of an accident."}])
    with pytest.raises(RuleError):
        validate([{**ok, "source": ""}])
    with pytest.raises(RuleError):
        validate([ok, ok])
    with pytest.raises(RuleError):
        validate([{**ok, "areas": ["lottery"]}])


def test_every_planet_house_and_transit_has_a_rule():
    ids = {f for r in load_rules() for f in r.when}
    for g in GRAHAS:
        for h in range(1, 13):
            assert f"natal.{g}.house={h}" in ids
            assert f"transit.{g}.house_from_moon={h}" in ids
        assert f"dasha.maha={g}" in ids


def test_classical_transit_table():
    by_id = {r.id: r for r in load_rules()}
    # Jupiter favourable in 2, 5, 7, 9, 11 from the Moon; Saturn in 3, 6, 11.
    assert [h for h in range(1, 13) if by_id[f"transit.jupiter.moon{h}"].polarity == "supportive"] == [2, 5, 7, 9, 11]
    assert [h for h in range(1, 13) if by_id[f"transit.saturn.moon{h}"].polarity == "supportive"] == [3, 6, 11]


def test_rules_fire_on_a_real_chart():
    k = compute_kundli(BirthInput(date(1990, 5, 17), time(10, 0), "Asia/Kolkata", 28.61, 77.21))
    facts = all_facts(k, datetime(2026, 12, 23, 6, 0, tzinfo=timezone.utc))
    matched = match(facts.keys())
    ids = {r.id for r in matched}
    assert "natal.venus.house9" in ids  # Venus in Pisces, 9th from Karka lagna
    assert "dasha.maha.jupiter" in ids
    assert any(i.startswith("transit.saturn.moon") for i in ids)
    # Every condition of every matched rule is a real fact of this chart.
    for r in matched:
        assert all(f in facts for f in r.when)


def test_fact_texts_are_plain_statements():
    k = compute_kundli(BirthInput(date(1990, 5, 17), time(10, 0), "Asia/Kolkata", 28.61, 77.21))
    f = natal_facts(k)
    assert f["natal.venus.dignity=exalted"].text == "Venus is exalted in its sign."
    assert "natal.lagna.sign=karka" in f
