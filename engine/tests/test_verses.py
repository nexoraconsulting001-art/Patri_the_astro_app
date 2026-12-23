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


def test_every_checked_verse_matches_the_critical_edition():
    for v in load_verses():
        r = REPORT[v.id]
        assert v.checked
        assert r["matches_critical_edition"], v.id
        assert r["iast_matches_devanagari"], v.id
        # Any difference from the second edition must be explained in the notes.
        if r["witness_diffs"]:
            assert v.notes, v.id


def test_meanings_are_our_own_words():
    # Longest run of words shared with the reference translation stays short.
    assert max(r["meaning_longest_shared_words"] for r in REPORT.values()) <= 5


def test_iast_is_generated_from_devanagari():
    sanscript = pytest.importorskip("indic_transliteration.sanscript")
    for v in load_verses():
        assert v.iast == sanscript.transliterate(v.devanagari, sanscript.DEVANAGARI, sanscript.IAST), v.id


def test_validator_refuses_unsafe_or_unsourced():
    raw = json.loads(VERSES_PATH.read_text(encoding="utf-8"))[0]
    with pytest.raises(VerseError):
        validate([{**raw, "meaning_en": "This will definitely bring wealth."}])
    with pytest.raises(VerseError):
        validate([{**raw, "sources": raw["sources"][:1]}])
    with pytest.raises(VerseError):
        validate([raw, raw])


def test_area_lookup_and_citation():
    career = for_areas(["career"], book="bhagavad_gita")
    assert any(v.id == "gita.2.47" for v in career)
    v = next(v for v in load_verses() if v.id == "valmiki.2.18.33")
    assert v.citation == "Valmiki Ramayana 2.18.33 (vulgate 2.21.40)"
