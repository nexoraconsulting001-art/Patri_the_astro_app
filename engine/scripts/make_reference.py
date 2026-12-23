"""Generate tests/reference/swisseph_reference.json with Swiss Ephemeris.

TEST-ONLY TOOL. Swiss Ephemeris (AGPL) is used here purely as an independent
reference to check our own calculations. patri_engine never imports it and it
is never shipped or served.

Usage (from engine/):
    pip install -e .[reference]
    python scripts/make_reference.py --ephe data/swisseph

The Swiss Ephemeris data files (sepl_18.se1, semo_18.se1) come from
https://github.com/aloistr/swisseph/tree/master/ephe
"""

from __future__ import annotations

import argparse
import json
import random
from pathlib import Path

from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import swisseph as swe

OUT = Path(__file__).resolve().parent.parent / "tests" / "reference" / "swisseph_reference.json"

# (label, latitude, longitude east)
PLACES = [
    ("New Delhi", 28.6139, 77.2090),
    ("Mumbai", 19.0760, 72.8777),
    ("Kolkata", 22.5726, 88.3639),
    ("Chennai", 13.0827, 80.2707),
    ("Bengaluru", 12.9716, 77.5946),
    ("Hyderabad", 17.3850, 78.4867),
    ("Varanasi", 25.3176, 82.9739),
    ("Ayodhya", 26.7922, 82.1998),
    ("Guwahati", 26.1445, 91.7362),
    ("Srinagar", 34.0837, 74.7973),
    ("Kanyakumari", 8.0883, 77.5385),
    ("Kathmandu", 27.7172, 85.3240),
    ("London", 51.5072, -0.1276),
    ("New York", 40.7128, -74.0060),
    ("San Francisco", 37.7749, -122.4194),
    ("Toronto", 43.6532, -79.3832),
    ("Dubai", 25.2048, 55.2708),
    ("Singapore", 1.3521, 103.8198),
    ("Sydney", -33.8688, 151.2093),
    ("Auckland", -36.8485, 174.7633),
    ("Johannesburg", -26.2041, 28.0473),
    ("Sao Paulo", -23.5505, -46.6333),
    ("Reykjavik", 64.1466, -21.9426),
    ("Anchorage", 61.2181, -149.9003),
    ("Ushuaia", -54.8019, -68.3030),
]

# Hand-picked cases (UTC): historic dates, Indian wartime clock, edge years.
FIXED = [
    ("Independence midnight Delhi", (1947, 8, 14, 18, 30, 0), "New Delhi"),
    ("India wartime clock 1943", (1943, 3, 1, 1, 0, 0), "Kolkata"),
    ("Early range 1850", (1850, 1, 15, 6, 0, 0), "Varanasi"),
    ("Late range 2149", (2149, 12, 1, 12, 0, 0), "Mumbai"),
    ("J2000 noon", (2000, 1, 1, 12, 0, 0), "London"),
    ("Leap second day", (2016, 12, 31, 23, 59, 59), "Singapore"),
    ("Pre-1972 UT era", (1969, 7, 20, 20, 17, 0), "New York"),
    ("Southern high lat", (1985, 6, 21, 3, 0, 0), "Ushuaia"),
    ("Northern high lat", (1999, 12, 21, 15, 0, 0), "Reykjavik"),
    ("Near equator", (2010, 3, 20, 17, 32, 0), "Singapore"),
]

BODIES = [
    ("sun", swe.SUN),
    ("moon", swe.MOON),
    ("mercury", swe.MERCURY),
    ("venus", swe.VENUS),
    ("mars", swe.MARS),
    ("jupiter", swe.JUPITER),
    ("saturn", swe.SATURN),
    ("rahu", swe.TRUE_NODE),
]


def case(label, ymdhms, place):
    lat, lon = next((p[1], p[2]) for p in PLACES if p[0] == place)
    y, mo, d, h, mi, s = ymdhms
    jd_tt, jd_ut = swe.utc_to_jd(y, mo, d, h, mi, s, swe.GREG_CAL)
    flags = swe.FLG_SWIEPH | swe.FLG_SIDEREAL | swe.FLG_SPEED
    bodies = {}
    for name, code in BODIES:
        x, _ = swe.calc_ut(jd_ut, code, flags)
        bodies[name] = {"longitude": x[0], "speed": x[3]}
    _cusps, ascmc = swe.houses_ex(jd_ut, lat, lon, b"W", swe.FLG_SIDEREAL)
    return {
        "label": label,
        "utc": [y, mo, d, h, mi, s],
        "place": place,
        "latitude": lat,
        "longitude": lon,
        "jd_ut": jd_ut,
        "jd_tt": jd_tt,
        "ayanamsa_mean": swe.get_ayanamsa_ex_ut(jd_ut, swe.FLG_SWIEPH | swe.FLG_NONUT)[1],
        "lagna": ascmc[0],
        "bodies": bodies,
    }


PANCHANG_PLACES = [
    ("New Delhi", "Asia/Kolkata"),
    ("Mumbai", "Asia/Kolkata"),
    ("Chennai", "Asia/Kolkata"),
    ("Kolkata", "Asia/Kolkata"),
    ("London", "Europe/London"),
    ("New York", "America/New_York"),
]
PANCHANG_DATES = [date(1975, 3, 21), date(1990, 8, 15), date(2005, 11, 1), date(2020, 1, 24), date(2026, 12, 23), date(2035, 6, 10)]


def _sid(jd_ut, body):
    return swe.calc_ut(jd_ut, body, swe.FLG_SWIEPH | swe.FLG_SIDEREAL)[0][0]


def _elong(jd):
    return (_sid(jd, swe.MOON) - _sid(jd, swe.SUN)) % 360


def _moon(jd):
    return _sid(jd, swe.MOON)


def _yoga(jd):
    return (_sid(jd, swe.MOON) + _sid(jd, swe.SUN)) % 360


def _next_crossing(fn, jd, width):
    """First time after jd when the increasing angle fn reaches the next
    multiple of width (independent of the engine's own solver)."""
    target = (int(fn(jd) // width) + 1) * width % 360

    def gap(x):
        return ((fn(x) - target + 180) % 360) - 180

    lo = jd
    hi = jd + 0.05
    while gap(hi) < 0:
        lo, hi = hi, hi + 0.05
    for _ in range(50):
        mid = (lo + hi) / 2
        if gap(mid) < 0:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def panchang_case(place, tz, day):
    lat, lon = next((p[1], p[2]) for p in PLACES if p[0] == place)
    midnight = datetime.combine(day, datetime.min.time(), ZoneInfo(tz)).astimezone(timezone.utc)
    jd0 = swe.utc_to_jd(midnight.year, midnight.month, midnight.day, midnight.hour, midnight.minute, 0, swe.GREG_CAL)[1]
    geo = (lon, lat, 0.0)
    rise = swe.rise_trans(jd0, swe.SUN, swe.CALC_RISE, geo)[1][0]
    sset = swe.rise_trans(jd0, swe.SUN, swe.CALC_SET, geo)[1][0]
    return {
        "place": place,
        "tz": tz,
        "date": day.isoformat(),
        "latitude": lat,
        "longitude": lon,
        "sunrise_jd_ut": rise,
        "sunset_jd_ut": sset,
        "tithi_index": int(_elong(rise) // 12),
        "tithi_end_jd_ut": _next_crossing(_elong, rise, 12),
        "nakshatra_index": int(_moon(rise) // (360 / 27)),
        "nakshatra_end_jd_ut": _next_crossing(_moon, rise, 360 / 27),
        "yoga_index": int(_yoga(rise) // (360 / 27)),
        "yoga_end_jd_ut": _next_crossing(_yoga, rise, 360 / 27),
        "karana_index": int(_elong(rise) // 6),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ephe", required=True, help="folder with sepl_18.se1 and semo_18.se1")
    args = ap.parse_args()
    swe.set_ephe_path(args.ephe)
    swe.set_sid_mode(swe.SIDM_LAHIRI)

    cases = [case(*c) for c in FIXED]
    rng = random.Random(20261223)
    while len(cases) < 100:
        r = rng.random()
        year = rng.randint(1851, 1899) if r < 0.05 else rng.randint(2101, 2148) if r < 0.10 else rng.randint(1900, 2100)
        ymdhms = (year, rng.randint(1, 12), rng.randint(1, 28), rng.randint(0, 23), rng.randint(0, 59), rng.randint(0, 59))
        place = rng.choice(PLACES)[0]
        cases.append(case(f"random {len(cases) + 1}", ymdhms, place))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        json.dumps(
            {
                "generator": f"Swiss Ephemeris {swe.version} (pyswisseph), SIDM_LAHIRI, TRUE_NODE, Swiss .se1 files",
                "cases": cases,
                "panchang": [panchang_case(p, tz, d) for p, tz in PANCHANG_PLACES for d in PANCHANG_DATES],
            },
            indent=1,
        )
        + "\n"
    )
    print(f"wrote {len(cases)} chart cases and 36 panchang days to {OUT}")


if __name__ == "__main__":
    main()
