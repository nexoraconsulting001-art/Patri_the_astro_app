"""Daily panchang for a place: sunrise/sunset, tithi, vara, nakshatra, yoga,
karana with start and end times, Rahu kaal and Abhijit muhurat.

Conventions (recorded in SETTINGS):
- Sunrise/sunset: upper limb of the Sun on the horizon with standard
  atmospheric refraction (Sun's altitude -0.8333 deg), as in Skyfield's almanac
  and Swiss Ephemeris' default.
- Vara (weekday) runs from sunrise to the next sunrise.
- Tithi = (Moon - Sun) / 12 deg; karana = half a tithi; yoga = (sidereal Sun +
  sidereal Moon) / 13 deg 20 min; nakshatra from the sidereal Moon.
- Rahu kaal = one eighth of daytime; Abhijit = 8th of 15 daytime muhurtas.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from skyfield import almanac
from skyfield.api import wgs84

from . import ayanamsa as _ay
from .ephemeris import check_in_range, ephemeris, timescale
from .nakshatra import NAKSHATRAS
from .positions import tropical_longitude

TITHIS = [
    "pratipada", "dwitiya", "tritiya", "chaturthi", "panchami", "shashthi", "saptami",
    "ashtami", "navami", "dashami", "ekadashi", "dwadashi", "trayodashi", "chaturdashi",
]
YOGAS = [
    "vishkambha", "priti", "ayushman", "saubhagya", "shobhana", "atiganda", "sukarma",
    "dhriti", "shula", "ganda", "vriddhi", "dhruva", "vyaghata", "harshana", "vajra",
    "siddhi", "vyatipata", "variyan", "parigha", "shiva", "siddha", "sadhya", "shubha",
    "shukla", "brahma", "indra", "vaidhriti",
]
MOVABLE_KARANAS = ["bava", "balava", "kaulava", "taitila", "gara", "vanija", "vishti"]
VARAS = ["somavara", "mangalavara", "budhavara", "guruvara", "shukravara", "shanivara", "ravivara"]
# Python weekday(): Monday = 0. Rahu kaal part (1-8) of daytime per weekday.
RAHU_KAAL_PART = {0: 2, 1: 7, 2: 5, 3: 6, 4: 4, 5: 3, 6: 8}


def tithi_name(index: int) -> tuple[str, str]:
    """index 0-29 -> (paksha, name). 14 = purnima, 29 = amavasya."""
    paksha = "shukla" if index < 15 else "krishna"
    n = index % 15
    if n == 14:
        return paksha, "purnima" if index == 14 else "amavasya"
    return paksha, TITHIS[n]


def karana_name(index: int) -> str:
    """index 0-59 over the lunar month (each = half a tithi)."""
    if index == 0:
        return "kimstughna"
    if index >= 57:
        return ["shakuni", "chatushpada", "naga"][index - 57]
    return MOVABLE_KARANAS[(index - 1) % 7]


# --- angle functions (degrees) -------------------------------------------

def _sid(t, body):
    return (tropical_longitude(t, body) - _ay.lahiri_true(t)) % 360.0


def elongation(t) -> float:
    return (tropical_longitude(t, "moon") - tropical_longitude(t, "sun")) % 360.0


def moon_sidereal(t) -> float:
    return _sid(t, "moon")


def yoga_angle(t) -> float:
    return (_sid(t, "sun") + _sid(t, "moon")) % 360.0


def _crossing(fn, t, target, direction):
    """Time when the increasing angle fn reaches `target` (deg), searching
    forward (direction=+1) or backward (-1) from t. Accurate to ~1 second."""
    ts = timescale()

    def gap(tt):  # signed distance from target, -180..180
        return ((fn(tt) - target + 180.0) % 360.0) - 180.0

    step = 1.0 / 12.0  # 2 hours
    a = t
    ga = gap(a)
    for _ in range(24 * 3):  # up to 6 days
        b = ts.tt_jd(a.tt + direction * step)
        gb = gap(b)
        if (ga < 0) != (gb < 0) and abs(ga - gb) < 180:
            lo, hi = (a, b) if direction > 0 else (b, a)
            glo = gap(lo)
            for _ in range(40):
                mid = ts.tt_jd((lo.tt + hi.tt) / 2)
                gm = gap(mid)
                if (gm < 0) == (glo < 0):
                    lo, glo = mid, gm
                else:
                    hi = mid
                if (hi.tt - lo.tt) * 86400 < 0.5:
                    break
            return ts.tt_jd((lo.tt + hi.tt) / 2)
        a, ga = b, gb
    raise RuntimeError("crossing not found")


def _span(fn, t, width):
    x = fn(t)
    i = int(x // width)
    start = _crossing(fn, t, i * width, -1)
    end = _crossing(fn, t, ((i + 1) * width) % 360.0, +1)
    return i, start, end


# --- the panchang ----------------------------------------------------------

@dataclass
class Element:
    index: int
    name: str
    start: str  # local ISO time
    end: str


@dataclass
class Panchang:
    date: str
    tz: str
    sunrise: str | None
    sunset: str | None
    vara: str
    tithi: Element
    paksha: str
    nakshatra: Element
    yoga: Element
    karana: Element
    rahu_kaal: tuple[str, str] | None
    abhijit: tuple[str, str] | None
    abhijit_traditionally_avoided: bool  # Wednesday

    def to_dict(self) -> dict:
        return asdict(self)


def _local(t, zone) -> str:
    return t.utc_datetime().astimezone(zone).isoformat(timespec="seconds")


def sun_rise_set(day: date, tz: str, latitude: float, longitude: float):
    """(sunrise, sunset) Skyfield Times for the local civil date, or None
    where the Sun does not rise or set."""
    zone = ZoneInfo(tz)
    ts = timescale()
    eph = ephemeris()
    start = datetime.combine(day, time(0, 0), zone)
    t0 = ts.from_datetime(start)
    t1 = ts.from_datetime(start + timedelta(days=1))
    place = eph["earth"] + wgs84.latlon(latitude, longitude)
    rises, _ = almanac.find_risings(place, eph["sun"], t0, t1)
    sets, _ = almanac.find_settings(place, eph["sun"], t0, t1)
    rise = rises[0] if len(rises) else None
    sset = sets[0] if len(sets) else None
    return rise, sset


def compute_panchang(day: date, tz: str, latitude: float, longitude: float) -> Panchang:
    """Panchang elements in force at sunrise of the given local date
    (local noon if the Sun does not rise)."""
    zone = ZoneInfo(tz)
    ts = timescale()
    rise, sset = sun_rise_set(day, tz, latitude, longitude)
    ref = rise if rise is not None else ts.from_datetime(datetime.combine(day, time(12, 0), zone))
    check_in_range(ref)

    ti, ts_, te = _span(elongation, ref, 12.0)
    paksha, tname = tithi_name(ti)
    ni, ns, ne = _span(moon_sidereal, ref, 360.0 / 27.0)
    yi, ys, ye = _span(yoga_angle, ref, 360.0 / 27.0)
    ki, ks, ke = _span(elongation, ref, 6.0)

    weekday = day.weekday()
    rahu = abhijit = None
    if rise is not None and sset is not None and sset.tt > rise.tt:
        dur = sset.tt - rise.tt
        part = RAHU_KAAL_PART[weekday]
        r0 = ts.tt_jd(rise.tt + dur * (part - 1) / 8)
        r1 = ts.tt_jd(rise.tt + dur * part / 8)
        rahu = (_local(r0, zone), _local(r1, zone))
        a0 = ts.tt_jd(rise.tt + dur * 7 / 15)
        a1 = ts.tt_jd(rise.tt + dur * 8 / 15)
        abhijit = (_local(a0, zone), _local(a1, zone))

    return Panchang(
        date=day.isoformat(),
        tz=tz,
        sunrise=_local(rise, zone) if rise is not None else None,
        sunset=_local(sset, zone) if sset is not None else None,
        vara=VARAS[weekday],
        tithi=Element(ti, tname, _local(ts_, zone), _local(te, zone)),
        paksha=paksha,
        nakshatra=Element(ni, NAKSHATRAS[ni], _local(ns, zone), _local(ne, zone)),
        yoga=Element(yi, YOGAS[yi], _local(ys, zone), _local(ye, zone)),
        karana=Element(ki, karana_name(ki), _local(ks, zone), _local(ke, zone)),
        rahu_kaal=rahu,
        abhijit=abhijit,
        abhijit_traditionally_avoided=weekday == 2,
    )
