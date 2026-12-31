"""Step 2: the kundli built on the step-1 positions.

Adds, for each graha: whole-sign house from the lagna and from the Moon
(Chandra lagna), nakshatra/pada/lord, dignity, combustion, D9 and D10 signs.
Plus the Vimshottari dasha timeline.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone

from .chart import BirthInput, Chart, compute_birth_chart
from .dasha import DashaBalance, Period, balance_at_birth, current_periods, mahadashas
from .dignity import SIGN_LORDS, dignity, is_combust
from .nakshatra import nakshatra_of
from .timeconv import local_to_utc
from .vargas import dasamsa_sign, navamsa_sign
from .zodiac import SIGNS


def house_from(sign: int, first_house_sign: int) -> int:
    return (sign - first_house_sign) % 12 + 1


@dataclass
class GrahaDetail:
    name: str
    longitude: float
    sign: int
    sign_name: str
    sign_lord: str
    degree: float
    retrograde: bool
    house: int | None  # from lagna (None if no lagna)
    house_from_moon: int
    nakshatra: str
    nakshatra_pada: int
    nakshatra_lord: str
    dignity: str | None
    combust: bool
    d9_sign: int
    d10_sign: int


@dataclass
class Kundli:
    chart: Chart
    grahas: list[GrahaDetail]
    lagna_nakshatra: str | None
    lagna_d9_sign: int | None
    lagna_d10_sign: int | None
    dasha_balance: DashaBalance
    dashas: list[Period] = field(repr=False, default_factory=list)

    def graha(self, name: str) -> GrahaDetail:
        return next(g for g in self.grahas if g.name == name)

    def current_dasha(self, when: datetime | None = None) -> list[Period]:
        return current_periods(self.dashas, when or datetime.now(timezone.utc))

    def to_dict(self) -> dict:
        return asdict(self)


def build_kundli(chart: Chart, birth_utc: datetime) -> Kundli:
    sun = chart.body("sun")
    moon = chart.body("moon")
    lagna_sign = chart.lagna.sign if chart.lagna else None
    grahas = []
    for b in chart.bodies:
        n = nakshatra_of(b.longitude)
        grahas.append(
            GrahaDetail(
                name=b.name,
                longitude=b.longitude,
                sign=b.sign,
                sign_name=SIGNS[b.sign][0],
                sign_lord=SIGN_LORDS[b.sign],
                degree=b.degree,
                retrograde=b.retrograde,
                house=house_from(b.sign, lagna_sign) if lagna_sign is not None else None,
                house_from_moon=house_from(b.sign, moon.sign),
                nakshatra=n.name,
                nakshatra_pada=n.pada,
                nakshatra_lord=n.lord,
                dignity=dignity(b.name, b.longitude),
                combust=b.name != "sun" and is_combust(b.name, b.longitude, sun.longitude, b.retrograde),
                d9_sign=navamsa_sign(b.longitude),
                d10_sign=dasamsa_sign(b.longitude),
            )
        )
    lag = chart.lagna
    return Kundli(
        chart=chart,
        grahas=grahas,
        lagna_nakshatra=nakshatra_of(lag.longitude).name if lag else None,
        lagna_d9_sign=navamsa_sign(lag.longitude) if lag else None,
        lagna_d10_sign=dasamsa_sign(lag.longitude) if lag else None,
        dasha_balance=balance_at_birth(moon.longitude),
        dashas=mahadashas(moon.longitude, birth_utc),
    )


def compute_kundli(birth: BirthInput) -> Kundli:
    chart = compute_birth_chart(birth)
    local = datetime.combine(birth.birth_date, birth.birth_time)
    return build_kundli(chart, local_to_utc(local, birth.tz).utc)
