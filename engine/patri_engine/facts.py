"""Turns a kundli (and optionally today's transits) into a flat set of facts.

Each fact has a stable ID such as `natal.jupiter.house=10` and a plain
English statement. Rules match on these IDs, and the AI layer may only state
what these facts and the matched rules say, citing the IDs.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

from .chart import compute_positions_at, skyfield_time
from .kundli import Kundli, house_from
from .transits import saturn_status
from .yogas import find_yogas, kaal_sarp, manglik
from .zodiac import SIGNS


@dataclass(frozen=True)
class Fact:
    id: str
    text: str


def _add(out: dict, fid: str, text: str) -> None:
    out[fid] = Fact(fid, text)


def natal_facts(k: Kundli) -> dict[str, Fact]:
    out: dict[str, Fact] = {}
    if k.chart.lagna:
        _add(out, f"natal.lagna.sign={k.chart.lagna.sign_name}", f"Lagna (ascendant) is {SIGNS[k.chart.lagna.sign][1]} ({k.chart.lagna.sign_name}).")
    for g in k.grahas:
        title = g.name.title()
        _add(out, f"natal.{g.name}.sign={g.sign_name}", f"{title} is in {SIGNS[g.sign][1]} ({g.sign_name}).")
        if g.house is not None:
            _add(out, f"natal.{g.name}.house={g.house}", f"{title} is in house {g.house} from the lagna.")
        _add(out, f"natal.{g.name}.house_from_moon={g.house_from_moon}", f"{title} is in house {g.house_from_moon} from the Moon.")
        _add(out, f"natal.{g.name}.nakshatra={g.nakshatra}", f"{title} is in {g.nakshatra.replace('_', ' ').title()} nakshatra, pada {g.nakshatra_pada}.")
        if g.dignity:
            _add(out, f"natal.{g.name}.dignity={g.dignity}", f"{title} is {g.dignity} in its sign.")
        if g.combust:
            _add(out, f"natal.{g.name}.combust", f"{title} is combust (close to the Sun).")
        if g.retrograde and g.name not in ("rahu", "ketu"):
            _add(out, f"natal.{g.name}.retrograde", f"{title} was retrograde at birth.")
    for y in find_yogas(k):
        _add(out, f"yoga.{y.key}", f"{y.key.replace('_', ' ').title()} yoga: {y.rule}.")
    for d in (manglik(k), kaal_sarp(k)):
        if d.present:
            _add(out, f"dosha.{d.key}", f"{d.key.replace('_', ' ').title()}: {d.rule}. {d.tradition_note}")
    return out


def dasha_facts(k: Kundli, when: datetime) -> dict[str, Fact]:
    out: dict[str, Fact] = {}
    periods = k.current_dasha(when)
    if periods:
        md, ad, pd = periods
        _add(out, f"dasha.maha={md.lord}", f"{md.lord.title()} mahadasha runs {md.start.date()} to {md.end.date()}.")
        _add(out, f"dasha.antar={md.lord}/{ad.lord}", f"{md.lord.title()}-{ad.lord.title()} antardasha runs {ad.start.date()} to {ad.end.date()}.")
        _add(out, f"dasha.pratyantar={pd.lord}", f"{pd.lord.title()} pratyantardasha runs {pd.start.date()} to {pd.end.date()}.")
    return out


def transit_facts(k: Kundli, when: datetime) -> dict[str, Fact]:
    out: dict[str, Fact] = {}
    moon_sign = k.graha("moon").sign
    lagna_sign = k.chart.lagna.sign if k.chart.lagna else None
    chart = compute_positions_at(skyfield_time(when))
    for b in chart.bodies:
        h = house_from(b.sign, moon_sign)
        _add(out, f"transit.{b.name}.house_from_moon={h}", f"Today {b.name.title()} moves through house {h} from your Moon ({SIGNS[b.sign][1]}).")
        if lagna_sign is not None:
            hl = house_from(b.sign, lagna_sign)
            _add(out, f"transit.{b.name}.house={hl}", f"Today {b.name.title()} moves through house {hl} from your lagna.")
        if b.retrograde and b.name not in ("rahu", "ketu", "sun", "moon"):
            _add(out, f"transit.{b.name}.retrograde", f"{b.name.title()} is retrograde today.")
    sat = saturn_status(chart.body("saturn").sign, moon_sign)
    if sat.phase:
        _add(out, f"transit.saturn.{sat.phase}", f"Saturn is in house {sat.house_from_moon} from your Moon: {sat.phase.replace('_', ' ')}.")
    return out


def all_facts(k: Kundli, when: datetime) -> dict[str, Fact]:
    out = natal_facts(k)
    out.update(dasha_facts(k, when))
    out.update(transit_facts(k, when))
    return out
