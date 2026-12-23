"""27 nakshatras of 13 deg 20 min, 4 padas each, with Vimshottari lords."""

from __future__ import annotations

from dataclasses import dataclass

from .zodiac import norm360

NAKSHATRAS = [
    "ashwini", "bharani", "krittika", "rohini", "mrigashira", "ardra",
    "punarvasu", "pushya", "ashlesha", "magha", "purva_phalguni", "uttara_phalguni",
    "hasta", "chitra", "swati", "vishakha", "anuradha", "jyeshtha",
    "mula", "purva_ashadha", "uttara_ashadha", "shravana", "dhanishta", "shatabhisha",
    "purva_bhadrapada", "uttara_bhadrapada", "revati",
]

# Vimshottari order; Ashwini is ruled by Ketu, then the cycle repeats every 9.
DASHA_ORDER = ["ketu", "venus", "sun", "moon", "mars", "rahu", "jupiter", "saturn", "mercury"]

SPAN = 360.0 / 27.0  # 13.333... degrees
PADA_SPAN = SPAN / 4.0  # 3.333... degrees


@dataclass
class NakshatraPosition:
    index: int  # 0 = Ashwini
    name: str
    pada: int  # 1-4
    lord: str
    fraction_elapsed: float  # 0-1 through the nakshatra


def nakshatra_of(lon: float) -> NakshatraPosition:
    lon = norm360(lon)
    # Multiply rather than divide by 13.333... so exact boundaries such as
    # 120 deg (start of Magha) are not lost to floating-point rounding.
    x = lon * 27.0 / 360.0
    idx = min(int(x), 26)
    pada = int(lon * 108.0 / 360.0) % 4 + 1
    within = lon - idx * SPAN
    return NakshatraPosition(
        index=idx,
        name=NAKSHATRAS[idx],
        pada=pada,
        lord=DASHA_ORDER[idx % 9],
        fraction_elapsed=within / SPAN,
    )
