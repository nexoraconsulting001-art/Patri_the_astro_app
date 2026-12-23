from datetime import date, time

import pytest

from patri_engine import BirthInput, compute_kundli
from patri_engine.rashifal import TARAS, aaj_ka_rashifal, load_guidance, tara_of
from patri_engine.rules import BANNED, load_rules
from patri_engine.verses import load_verses

LAUNCH_AREAS = {"self", "career", "money", "family", "education", "wellbeing", "spirituality", "relationships"}
PLACE = ("Asia/Kolkata", 28.61, 77.21)


@pytest.fixture(scope="module")
def kundli():
    return compute_kundli(BirthInput(date(1990, 5, 17), time(10, 0), *PLACE))


def test_tara_counts_from_the_birth_nakshatra():
    assert tara_of("ashwini", "ashwini") == (1, "janma")
    assert tara_of("ashwini", "bharani") == (2, "sampat")
    assert tara_of("ashwini", "ashlesha") == (9, "parama_mitra")
    assert tara_of("ashwini", "magha") == (1, "janma")  # 10th star starts the next nine
    assert tara_of("revati", "ashwini") == (2, "sampat")  # wraps around


def test_every_tara_has_a_rule():
    ids = {r.id for r in load_rules()}
    assert {f"daily.tara.{t}" for t in TARAS} <= ids


def test_guidance_lines_cover_every_area_and_tone():
    g = load_guidance()
    for section in ("marg", "sankalp"):
        assert set(g[section]) == LAUNCH_AREAS
        for by_tone in g[section].values():
            assert set(by_tone) == {"supportive", "needs_care"}
            for text in by_tone.values():
                assert text["en"] and text["hi"] and not BANNED.search(text["en"])


def test_daily_reading_is_grounded_and_complete(kundli):
    r = aaj_ka_rashifal(kundli, date(2026, 12, 23), *PLACE, user_key="u1")
    assert r.highlights[0].rule_id.startswith("transit.moon.moon")
    assert r.highlights[1].rule_id == f"daily.tara.{r.tara['name']}"
    for h in r.highlights:
        assert h.fact_ids and set(h.fact_ids) <= set(r.facts)
    # The Moon rule's house matches the computed transit fact.
    moon_fact = next(f for f in r.facts if f.startswith("transit.moon.house_from_moon="))
    assert r.highlights[0].rule_id == "transit.moon.moon" + moon_fact.split("=")[1]
    assert r.tone in {"supportive", "mixed", "needs_care"}
    assert r.focus_areas and set(r.focus_areas) <= LAUNCH_AREAS
    checked = {v.id: v for v in load_verses() if v.checked}
    assert r.krishna_verse.id.startswith("gita.") and r.krishna_verse.id in checked
    assert r.ram_verse.id.startswith("valmiki.") and r.ram_verse.id in checked
    assert r.krishna_verse.meaning_hi and r.ram_verse.meaning_hi
    assert r.aaj_ka_marg["en"] and r.aaj_ka_marg["hi"] and r.sankalp["hi"]
    assert r.panchang["date"] == "2026-12-23"
    assert r.to_dict()["krishna_verse"]["citation"].startswith("Bhagavad Gita")


def test_same_inputs_give_the_same_reading_and_recent_verses_are_skipped(kundli):
    a = aaj_ka_rashifal(kundli, date(2026, 12, 24), *PLACE, user_key="u1")
    b = aaj_ka_rashifal(kundli, date(2026, 12, 24), *PLACE, user_key="u1")
    assert a.to_dict() == b.to_dict()
    c = aaj_ka_rashifal(kundli, date(2026, 12, 24), *PLACE, user_key="u1",
                        recent_verse_ids={a.krishna_verse.id, a.ram_verse.id})
    assert c.krishna_verse.id != a.krishna_verse.id
    assert c.ram_verse.id != a.ram_verse.id


def test_a_week_of_readings_moves_with_the_moon(kundli):
    houses = set()
    for d in range(1, 8):
        r = aaj_ka_rashifal(kundli, date(2027, 1, d), *PLACE)
        houses.add(r.highlights[0].rule_id)
    assert len(houses) >= 3  # the Moon changes sign every 2-3 days
