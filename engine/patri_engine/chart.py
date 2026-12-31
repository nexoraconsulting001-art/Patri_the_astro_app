"""Step 1 chart: sidereal positions of the grahas, Rahu/Ketu and the lagna."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from datetime import date, datetime, time, timezone

from . import ayanamsa as _ay
from .ephemeris import check_in_range, timescale
from .lagna import ascendant_tropical
from .positions import BODIES, tropical_longitude, true_node_tropical
from .settings import ENGINE_VERSION, SETTINGS
from .timeconv import local_to_utc
from .zodiac import SIGNS, degree_in_sign, distance_to_sign_edge, norm360, sign_index

SPEED_STEP_DAYS = 1.0 / 48.0  # +/- 30 minutes for the central difference

# Warning thresholds
LAGNA_EDGE_DEG = 1.0  # lagna moves ~1 degree in ~4 minutes of birth time
BODY_EDGE_DEG = 0.25  # mostly matters for the Moon (~30 minutes of motion)


@dataclass(frozen=True)
class BirthInput:
    birth_date: date
    birth_time: time  # local clock time at the birth place
    tz: str  # IANA zone, e.g. "Asia/Kolkata"
    latitude: float  # degrees, north positive
    longitude: float  # degrees, east positive


@dataclass
class BodyPosition:
    name: str
    longitude: float  # sidereal, degrees 0-360
    sign: int  # 0 = Mesha
    sign_name: str
    degree: float  # degrees within the sign
    speed: float  # degrees per day (negative = retrograde)
    retrograde: bool


@dataclass
class Chart:
    engine_version: str
    settings: dict
    utc: str
    jd_ut: float
    ayanamsa: float  # mean Lahiri ayanamsa, degrees (what astrologers quote)
    lagna: BodyPosition | None
    bodies: list[BodyPosition]
    warnings: list[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return asdict(self)

    def body(self, name: str) -> BodyPosition:
        for b in self.bodies:
            if b.name == name:
                return b
        raise KeyError(name)


def skyfield_time(utc: datetime):
    """UTC datetime -> Skyfield Time.

    From 1972 civil time follows UTC (with leap seconds). Before 1972 we treat
    clock time as UT1, the same convention Swiss Ephemeris uses, because the
    modern UTC scale did not exist then.
    """
    ts = timescale()
    if utc.tzinfo is None:
        raise ValueError("utc must be timezone-aware")
    utc = utc.astimezone(timezone.utc)
    if utc.year >= 1972:
        return ts.from_datetime(utc)
    sec = utc.second + utc.microsecond / 1e6
    return ts.ut1(utc.year, utc.month, utc.day, utc.hour, utc.minute, sec)


def _position(name: str, lon: float, speed: float) -> BodyPosition:
    lon = norm360(lon)
    s = sign_index(lon)
    return BodyPosition(
        name=name,
        longitude=lon,
        sign=s,
        sign_name=SIGNS[s][0],
        degree=degree_in_sign(lon),
        speed=speed,
        retrograde=speed < 0,
    )


def _sidereal_series(t, fn) -> tuple[float, float]:
    """Sidereal longitude at t and its speed (deg/day) by central difference."""
    ts = timescale()
    vals = []
    for dt in (-SPEED_STEP_DAYS, 0.0, SPEED_STEP_DAYS):
        tt = ts.tt_jd(t.tt + dt) if dt else t
        vals.append(norm360(fn(tt) - _ay.lahiri_true(tt)))
    d = ((vals[2] - vals[0] + 180.0) % 360.0) - 180.0
    return vals[1], d / (2 * SPEED_STEP_DAYS)


def compute_positions_at(
    t,
    latitude: float | None = None,
    longitude: float | None = None,
    utc: datetime | None = None,
) -> Chart:
    """Positions for a Skyfield Time (used for births and daily transits).
    The lagna is computed only when a place is given."""
    check_in_range(t)
    bodies: list[BodyPosition] = []
    for name in BODIES:
        lon, spd = _sidereal_series(t, lambda tt, n=name: tropical_longitude(tt, n))
        bodies.append(_position(name, lon, spd))
    rahu, rahu_spd = _sidereal_series(t, true_node_tropical)
    bodies.append(_position("rahu", rahu, rahu_spd))
    bodies.append(_position("ketu", rahu + 180.0, rahu_spd))

    lagna = None
    warnings: list[str] = []
    if latitude is not None and longitude is not None:
        asc = ascendant_tropical(t, latitude, longitude) - _ay.lahiri_true(t)
        lagna = _position("lagna", asc, 0.0)
        lagna.retrograde = False
        if distance_to_sign_edge(lagna.longitude) < LAGNA_EDGE_DEG:
            warnings.append("lagna_near_sign_edge")
    moon = next(b for b in bodies if b.name == "moon")
    if distance_to_sign_edge(moon.longitude) < BODY_EDGE_DEG:
        warnings.append("moon_near_sign_edge")

    return Chart(
        engine_version=ENGINE_VERSION,
        settings=dict(SETTINGS),
        # Before 1972 Skyfield's UTC label differs from clock time (UT1), so
        # prefer the UTC the caller converted from the birth clock time.
        utc=utc.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ") if utc else t.utc_iso(places=0),
        jd_ut=float(t.ut1),
        ayanamsa=_ay.lahiri_mean(t),
        lagna=lagna,
        bodies=bodies,
        warnings=warnings,
    )


def compute_birth_chart(birth: BirthInput) -> Chart:
    local = datetime.combine(birth.birth_date, birth.birth_time)
    wt = local_to_utc(local, birth.tz)
    t = skyfield_time(wt.utc)
    chart = compute_positions_at(t, birth.latitude, birth.longitude, utc=wt.utc)
    if wt.ambiguous:
        chart.warnings.append("time_ambiguous_dst")
    if wt.nonexistent:
        chart.warnings.append("time_nonexistent_dst")
    if birth.birth_time.hour == 23 and birth.birth_time.minute >= 30 or (
        birth.birth_time.hour == 0 and birth.birth_time.minute < 30
    ):
        chart.warnings.append("birth_near_midnight")
    if birth.tz == "Asia/Kolkata" and birth.birth_date.year < 1956:
        # Bombay and Calcutta kept their own local times until 1955; users may
        # have recorded those instead of IST.
        chart.warnings.append("india_pre_1956_local_time")
    return chart
