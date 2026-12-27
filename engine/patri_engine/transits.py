"""Gochar (transits): today's planets counted from the natal Moon and lagna,
plus Sade Sati and Saturn's dhaiya with exact start and end dates."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from datetime import datetime, timezone

import numpy as np
from skyfield.framelib import ecliptic_frame
from skyfield.nutationlib import iau2000a_radians, mean_obliquity
from skyfield.precessionlib import compute_precession

from . import ayanamsa as _ay
from .chart import compute_positions_at, skyfield_time
from .ephemeris import ephemeris, timescale
from .kundli import house_from
from .positions import BODIES, tropical_longitude
from .zodiac import sign_index


@dataclass
class TransitPlanet:
    name: str
    sign: int
    degree: float
    retrograde: bool
    house_from_moon: int
    house_from_lagna: int | None


@dataclass
class SaturnStatus:
    phase: str | None  # sade_sati_rising / sade_sati_peak / sade_sati_setting / kantaka_dhaiya / ashtama_dhaiya
    house_from_moon: int


def transits(when: datetime, natal_moon_sign: int, natal_lagna_sign: int | None) -> list[TransitPlanet]:
    chart = compute_positions_at(skyfield_time(when))
    return [
        TransitPlanet(
            name=b.name,
            sign=b.sign,
            degree=b.degree,
            retrograde=b.retrograde,
            house_from_moon=house_from(b.sign, natal_moon_sign),
            house_from_lagna=house_from(b.sign, natal_lagna_sign) if natal_lagna_sign is not None else None,
        )
        for b in chart.bodies
    ]


PHASES = {
    12: "sade_sati_rising",
    1: "sade_sati_peak",
    2: "sade_sati_setting",
    4: "kantaka_dhaiya",
    8: "ashtama_dhaiya",
}


def saturn_status(saturn_sign: int, natal_moon_sign: int) -> SaturnStatus:
    h = house_from(saturn_sign, natal_moon_sign)
    return SaturnStatus(PHASES.get(h), h)


def _saturn_sign(t) -> int:
    return sign_index(tropical_longitude(t, "saturn") - _ay.lahiri_true(t))


def _saturn_signs(t) -> np.ndarray:
    """Sidereal Saturn sign for an array of times (same formulas as _saturn_sign)."""
    eph = ephemeris()
    _lat, lon, _d = eph["earth"].at(t).observe(eph[BODIES["saturn"]]).apparent().frame_latlon(ecliptic_frame)
    w = np.einsum("ijn,j->in", compute_precession(t.tdb), _ay._EQUINOX_T0_IN_J2000)
    eps = np.radians(mean_obliquity(t.tdb) / 3600.0)
    mean = _ay.LAHIRI_AT_T0_DEG + np.degrees(np.arctan2(w[1] * np.cos(eps) + w[2] * np.sin(eps), w[0]))
    dpsi, _ = iau2000a_radians(t)
    sid = (lon.degrees - mean - np.degrees(dpsi)) % 360.0
    return (sid // 30).astype(int)


def saturn_ingresses(start: datetime, end: datetime) -> list[tuple[datetime, int]]:
    """[(time, new_sign)] whenever sidereal Saturn changes sign, including
    retrograde re-entries. Times accurate to about a minute."""
    ts = timescale()
    t = skyfield_time(start)
    t_end = skyfield_time(end)
    step = 2.0  # days; Saturn never crosses and recrosses a sign edge faster
    out = []
    # Coarse scan in one vectorised ephemeris call; each change is refined below.
    grid = np.append(np.arange(t.tt, t_end.tt, step), t_end.tt)
    signs = _saturn_signs(ts.tt_jd(grid))
    s_prev = _saturn_sign(t)
    for i in range(1, len(grid)):
        if signs[i] == signs[i - 1] and signs[i] == s_prev:
            continue
        t, nxt = ts.tt_jd(grid[i - 1]), ts.tt_jd(grid[i])
        s = _saturn_sign(nxt)
        if s != s_prev:
            lo, hi = t, nxt
            for _ in range(30):
                mid = ts.tt_jd((lo.tt + hi.tt) / 2)
                if _saturn_sign(mid) == s_prev:
                    lo = mid
                else:
                    hi = mid
                if (hi.tt - lo.tt) * 1440 < 1:
                    break
            out.append((hi.utc_datetime(), s))
            s_prev = s
    return out


@dataclass
class Window:
    phase: str
    start: datetime | None  # None = already running at the search start
    end: datetime | None  # None = still running at the search end

    def to_dict(self):
        return asdict(self)


def saturn_windows(natal_moon_sign: int, start: datetime, end: datetime) -> list[Window]:
    """Sade Sati phases and dhaiyas between start and end, one window per
    continuous stay (a retrograde exit and re-entry gives separate windows)."""
    current = saturn_status(_saturn_sign(skyfield_time(start)), natal_moon_sign).phase
    windows: list[Window] = []
    if current:
        windows.append(Window(current, None, None))
    for when, sign in saturn_ingresses(start, end):
        phase = saturn_status(sign, natal_moon_sign).phase
        if windows and windows[-1].end is None:
            windows[-1].end = when
        if phase:
            windows.append(Window(phase, when, None))
    return windows


def now_utc() -> datetime:
    return datetime.now(timezone.utc)
