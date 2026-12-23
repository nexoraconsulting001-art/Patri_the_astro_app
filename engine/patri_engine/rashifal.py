"""Aaj ka Rashifal: the daily reading.

For one person and one local date it gathers what changes day to day and
what frames it:

* the panchang at sunrise (tithi, nakshatra, yoga, karana, Rahu kaal);
* the Moon's transit counted from the natal Moon (Chandra bala; the Moon
  changes sign about every 2.25 days, so this is the main daily driver);
* the tara (count from the birth nakshatra to the day's nakshatra);
* the slower background: Saturn's phase, Jupiter's house from the Moon and
  the running dasha.

Every line comes from a rule in data/rules.json, matched on fact IDs, so the
reading says only what the rules say. Two verses are picked from the checked
library, one Gita (Krishna) and one Valmiki Ramayana (Ram), for the day's
focus areas. "Aaj ka marg" and the Sankalp are fixed, reviewed lines, not
generated text. The AI layer may narrate this later, citing the same facts.
"""

from __future__ import annotations

import hashlib
import json
from dataclasses import asdict, dataclass, field
from datetime import date, datetime, time, timezone
from functools import lru_cache
from pathlib import Path
from zoneinfo import ZoneInfo

from .facts import Fact, dasha_facts, transit_facts
from .kundli import Kundli
from .nakshatra import NAKSHATRAS
from .panchang import Panchang, compute_panchang, sun_rise_set
from .rules import BANNED, Rule, match
from .verses import Verse, load_verses

GUIDANCE_PATH = Path(__file__).resolve().parent / "data" / "rashifal.json"

# Tara bala: count from the birth nakshatra to the day's nakshatra, in nines.
TARAS = ["janma", "sampat", "vipat", "kshema", "pratyak", "sadhana", "naidhana", "mitra", "parama_mitra"]

# The verse library uses 8 launch areas; rules use a few finer ones.
VERSE_AREA = {
    "marriage": "relationships", "friends": "relationships", "children": "family",
    "home": "family", "travel": "self",
}

# Themes that suit a testing day versus a supportive day.
CARE_THEMES = {"patience", "steadiness", "resilience", "equanimity", "calm", "grief", "self_control",
               "detachment", "impermanence", "peace", "courage"}
SUPPORT_THEMES = {"effort", "duty", "skill", "karma", "dharma", "knowledge", "leadership", "focus",
                  "example", "responsibility", "kindness", "trust"}


@dataclass
class Highlight:
    rule_id: str
    kind: str
    areas: list[str]
    polarity: str
    meaning_en: str
    guidance_en: str
    fact_ids: list[str]


@dataclass
class DailyVerse:
    id: str
    citation: str
    speaker: str | None
    devanagari: str
    iast: str
    meaning_en: str
    meaning_hi: str


@dataclass
class Rashifal:
    date: str
    tz: str
    moon_sign: int
    tara: dict
    tone: str  # supportive | mixed | needs_care (from the Moon's transit and the tara)
    focus_areas: list[str]
    highlights: list[Highlight]
    krishna_verse: DailyVerse | None
    ram_verse: DailyVerse | None
    aaj_ka_marg: dict
    sankalp: dict
    panchang: dict
    facts: list[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return asdict(self)


@lru_cache(maxsize=1)
def load_guidance() -> dict:
    data = json.loads(GUIDANCE_PATH.read_text(encoding="utf-8"))
    for section in ("marg", "sankalp"):
        for area, by_tone in data[section].items():
            for tone, text in by_tone.items():
                if not text.get("en") or not text.get("hi"):
                    raise ValueError(f"{section}.{area}.{tone}: needs en and hi")
                m = BANNED.search(text["en"])
                if m:
                    raise ValueError(f"{section}.{area}.{tone}: banned word '{m.group(0)}'")
    return data


def tara_of(birth_nakshatra: str, day_nakshatra: str) -> tuple[int, str]:
    """(1-9, name) counting the birth nakshatra as 1."""
    count = (NAKSHATRAS.index(day_nakshatra) - NAKSHATRAS.index(birth_nakshatra)) % 27
    n = count % 9 + 1
    return n, TARAS[n - 1]


def daily_facts(k: Kundli, when: datetime, panchang: Panchang) -> dict[str, Fact]:
    out = dict(transit_facts(k, when))
    out.update(dasha_facts(k, when))
    n, name = tara_of(k.graha("moon").nakshatra, panchang.nakshatra.name)
    fid = f"daily.tara={name}"
    out[fid] = Fact(fid, f"Today's nakshatra {panchang.nakshatra.name.replace('_', ' ').title()} is tara {n} "
                         f"({name.replace('_', ' ').title()}) from your birth nakshatra.")
    return out


def _sunrise_utc(day: date, tz: str, latitude: float, longitude: float) -> datetime:
    rise, _ = sun_rise_set(day, tz, latitude, longitude)
    if rise is not None:
        return rise.utc_datetime()
    return datetime.combine(day, time(12, 0), ZoneInfo(tz)).astimezone(timezone.utc)


def _pick(cands: list[Verse], seed: str, recent: set[str]) -> Verse | None:
    fresh = [v for v in cands if v.id not in recent] or cands
    if not fresh:
        return None
    h = int(hashlib.sha256(seed.encode()).hexdigest(), 16)
    return fresh[h % len(fresh)]


def _verse_for(book: str, areas: list[str], tone: str, seed: str, recent: set[str]) -> Verse | None:
    want = set(areas)
    pool = [v for v in load_verses() if v.checked and v.book == book]
    themes = CARE_THEMES if tone == "needs_care" else SUPPORT_THEMES
    for test in (lambda v: want & set(v.areas) and themes & set(v.themes),
                 lambda v: want & set(v.areas),
                 lambda v: True):
        cands = sorted((v for v in pool if test(v)), key=lambda v: v.id)
        if cands:
            return _pick(cands, f"{seed}|{book}", recent)
    return None


def _daily(v: Verse | None) -> DailyVerse | None:
    if v is None:
        return None
    return DailyVerse(v.id, v.citation, v.speaker, v.devanagari, v.iast, v.meaning_en, v.meaning_hi)


def _highlight(r: Rule, facts: dict[str, Fact]) -> Highlight:
    ids = [f for f in (*r.when, *r.any) if f in facts]
    return Highlight(r.id, r.kind, list(r.areas), r.polarity, r.meaning_en, r.guidance_en, ids)


def aaj_ka_rashifal(k: Kundli, day: date, tz: str, latitude: float, longitude: float,
                    user_key: str = "", recent_verse_ids: frozenset[str] | set[str] = frozenset()) -> Rashifal:
    """The daily reading for `day` at the user's current place.

    `user_key` only varies which verse is picked (so two people with the same
    Moon do not always get the same verse); `recent_verse_ids` avoids repeats.
    """
    panchang = compute_panchang(day, tz, latitude, longitude)
    when = _sunrise_utc(day, tz, latitude, longitude)
    facts = daily_facts(k, when, panchang)
    rules = match(facts.keys())

    moon_rule = next(r for r in rules if r.id.startswith("transit.moon.moon"))
    tara_rule = next(r for r in rules if r.id.startswith("daily.tara."))
    background = [r for r in rules if r.id.startswith(("transit.saturn.sade", "transit.saturn.kantaka",
                                                       "transit.saturn.ashtama", "transit.jupiter.moon"))]
    dasha = [r for r in rules if r.kind == "dasha"][:1]
    highlights = [_highlight(r, facts) for r in (moon_rule, tara_rule, *background, *dasha)]

    pols = {moon_rule.polarity, tara_rule.polarity}
    tone = moon_rule.polarity if len(pols) == 1 else (
        "needs_care" if "needs_care" in pols and "supportive" not in pols else "mixed")

    focus: list[str] = []
    for a in moon_rule.areas:
        a = VERSE_AREA.get(a, a)
        if a not in focus:
            focus.append(a)

    seed = f"{day.isoformat()}|{user_key}|{k.graha('moon').sign}"
    recent = set(recent_verse_ids)
    krishna = _verse_for("bhagavad_gita", focus, tone, seed, recent)
    ram = _verse_for("valmiki_ramayana", focus, tone, seed, recent)

    g = load_guidance()
    lead = focus[0]
    # The Moon's transit is the day's driver, so it sets the tone of the advice line.
    marg_tone = "needs_care" if moon_rule.polarity == "needs_care" else "supportive"
    return Rashifal(
        date=day.isoformat(),
        tz=tz,
        moon_sign=k.graha("moon").sign,
        tara=dict(zip(("number", "name"), tara_of(k.graha("moon").nakshatra, panchang.nakshatra.name)),
                  polarity=tara_rule.polarity),
        tone=tone,
        focus_areas=focus,
        highlights=highlights,
        krishna_verse=_daily(krishna),
        ram_verse=_daily(ram),
        aaj_ka_marg=g["marg"][lead][marg_tone],
        sankalp=g["sankalp"][lead][marg_tone],
        panchang=panchang.to_dict(),
        facts=sorted(facts),
    )
