"""Vimshottari dasha (BPHS ch. 46).

The Moon's nakshatra at birth picks the first mahadasha lord; the part of the
nakshatra still to run sets how much of that mahadasha remains (balance at
birth). Antardashas divide each mahadasha in the same order starting with its
own lord, in proportion to the lords' years; pratyantardashas divide each
antardasha the same way.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timedelta

from .nakshatra import DASHA_ORDER, nakshatra_of
from .settings import SETTINGS

YEARS = {
    "ketu": 7, "venus": 20, "sun": 6, "moon": 10, "mars": 7,
    "rahu": 18, "jupiter": 16, "saturn": 19, "mercury": 17,
}
TOTAL_YEARS = 120
YEAR_DAYS = SETTINGS["dasha_year_days"]


@dataclass
class Period:
    lord: str
    start: datetime
    end: datetime
    level: int  # 1 maha, 2 antar, 3 pratyantar
    parent: tuple[str, ...] = ()
    sub: list["Period"] = field(default_factory=list)

    def contains(self, when: datetime) -> bool:
        return self.start <= when < self.end


def _sequence_from(lord: str) -> list[str]:
    i = DASHA_ORDER.index(lord)
    return DASHA_ORDER[i:] + DASHA_ORDER[:i]


def _split(parent: Period, level: int) -> list[Period]:
    total = parent.end - parent.start
    out, t = [], parent.start
    seq = _sequence_from(parent.lord)
    for i, lord in enumerate(seq):
        end = parent.end if i == len(seq) - 1 else t + total * (YEARS[lord] / TOTAL_YEARS)
        out.append(Period(lord, t, end, level, parent.parent + (parent.lord,)))
        t = end
    return out


@dataclass
class DashaBalance:
    lord: str
    years_remaining: float  # of the first mahadasha at birth


def balance_at_birth(moon_lon: float) -> DashaBalance:
    n = nakshatra_of(moon_lon)
    return DashaBalance(n.lord, YEARS[n.lord] * (1.0 - n.fraction_elapsed))


def mahadashas(moon_lon: float, birth: datetime, cycles: int = 1) -> list[Period]:
    """Mahadashas starting with the (backdated) beginning of the first one,
    covering `cycles` x 120 years, each with its antardashas filled in."""
    n = nakshatra_of(moon_lon)
    elapsed_years = YEARS[n.lord] * n.fraction_elapsed
    t = birth - timedelta(days=elapsed_years * YEAR_DAYS)
    out = []
    for lord in _sequence_from(n.lord) * cycles:
        end = t + timedelta(days=YEARS[lord] * YEAR_DAYS)
        md = Period(lord, t, end, 1)
        md.sub = _split(md, 2)
        out.append(md)
        t = end
    return out


def pratyantardashas(antar: Period) -> list[Period]:
    return _split(antar, 3)


def current_periods(mds: list[Period], when: datetime) -> list[Period]:
    """[maha, antar, pratyantar] running at `when` (empty if outside)."""
    for md in mds:
        if md.contains(when):
            for ad in md.sub:
                if ad.contains(when):
                    for pd in pratyantardashas(ad):
                        if pd.contains(when):
                            return [md, ad, pd]
    return []
