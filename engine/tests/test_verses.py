"""Verse library: format, safety, and the recorded comparison with two editions."""

import json
from pathlib import Path

import pytest

from patri_engine.verses import VERSES_PATH, VerseError, for_areas, load_verses, validate

REPORT = json.loads((Path(__file__).parent / "reference" / "verse_check.json").read_text(encoding="utf-8"))


def test_fifty_verses_split_evenly():
    vs = load_verses()
    assert len(vs) == 50
    assert sum(v.book == "bhagavad_gita" for v in vs) == 25
    assert sum(v.book == "valmiki_ramayana" for v in vs) == 25


def test_checked_means_three_editions_and_three_translations():
    for v in load_verses():
        r = REPORT[v.id]
        assert r["matches_critical_edition"], v.id
        assert r["iast_matches_devanagari"], v.id
        enough = r["editions_compared"] >= 3 and len(r["translations_compared"]) >= 3
        assert v.checked == enough, v.id
        # Any difference from another edition must be explained in the notes.
        if r["witness_diffs"] or r["third_edition_diffs"]:
            assert v.notes, v.id
        if not v.checked:
            assert "NOT CHECKED" in v.notes


def test_unchecked_verses_are_never_served():
    assert all(v.checked for v in for_areas(["self", "career", "family", "wellbeing", "spirituality",
                                              "relationships", "money", "education"]))


def test_meanings_are_our_own_words():
    # Longest run of words shared with the reference translation stays short.
    for r in REPORT.values():
        assert max([r["meaning_longest_shared_words"], *r["meaning_longest_shared_words_by_translation"].values()]) <= 5


def test_iast_is_generated_from_devanagari():
    sanscript = pytest.importorskip("indic_transliteration.sanscript")
    for v in load_verses():
        assert v.iast == sanscript.transliterate(v.devanagari, sanscript.DEVANAGARI, sanscript.IAST), v.id


def test_validator_refuses_unsafe_or_unsourced():
    raw = json.loads(VERSES_PATH.read_text(encoding="utf-8"))[0]
    with pytest.raises(VerseError):
        validate([{**raw, "meaning_en": "This will definitely bring wealth."}])
    with pytest.raises(VerseError):
        validate([{**raw, "sources": raw["sources"][:2]}])
    with pytest.raises(VerseError):
        validate([raw, raw])


def test_area_lookup_and_citation():
    career = for_areas(["career"], book="bhagavad_gita")
    assert any(v.id == "gita.2.47" for v in career)
    v = next(v for v in load_verses() if v.id == "valmiki.2.18.33")
    assert v.citation == "Valmiki Ramayana 2.18.33 (vulgate 2.21.40)"


LAUNCH_AREAS = ["self", "career", "money", "family", "education", "wellbeing", "spirituality", "relationships"]


def test_launch_set_is_50_checked_with_5_per_area():
    checked = [v for v in load_verses() if v.checked]
    assert len(checked) == 50
    assert sum(v.book == "bhagavad_gita" for v in checked) == 25
    for area in LAUNCH_AREAS:
        assert sum(area in v.areas for v in checked) >= 5, area


def test_hindi_meanings_are_own_wording():
    for v in load_verses():
        if v.checked:
            assert v.meaning_hi, v.id
        r = REPORT[v.id]
        if v.book == "bhagavad_gita":
            assert len(r["hindi_translations_compared"]) == 2, v.id
        assert max(r["meaning_hi_longest_shared_words_by_translation"].values(), default=0) <= 5, v.id


def test_checked_verse_without_hindi_is_rejected():
    raw = json.loads(VERSES_PATH.read_text(encoding="utf-8"))[0]
    with pytest.raises(VerseError):
        validate([{**raw, "meaning_hi": ""}])
    with pytest.raises(VerseError):
        validate([{**raw, "meaning_hi": "dharma"}])
