"""Our engine vs Swiss Ephemeris on 100 reference charts (1850-2149).

Limits: 1 arc-second for planets, true node and lagna; signs must match
whenever the reference is more than 2 arc-seconds from a sign edge.
"""

import json
from datetime import datetime, timezone
from pathlib import Path

import pytest

from patri_engine import ayanamsa as ay
from patri_engine.chart import compute_positions_at, skyfield_time
from patri_engine.ephemeris import timescale
from patri_engine.lagna import ascendant_tropical
from patri_engine.positions import tropical_longitude, true_node_tropical
from patri_engine.zodiac import distance_to_sign_edge, sign_index

from coverage_helper import require_coverage

REF = json.loads((Path(__file__).parent / "reference" / "swisseph_reference.json").read_text())
CASES = REF["cases"]
ARCSEC = 1 / 3600
TOL = 1.0 * ARCSEC


def diff(a, b):
    return abs(((a - b + 180.0) % 360.0) - 180.0)


def ids(c):
    return f"{c['label']}-{c['utc'][0]}"


def test_reference_has_100_charts():
    assert len(CASES) == 100


@pytest.mark.parametrize("case", CASES, ids=ids)
def test_planets_and_true_node(case):
    require_coverage(case["jd_tt"])
    # Same TT as the reference, so only the astronomy is compared here
    # (Delta T for future dates is a prediction and differs between models).
    t = timescale().tt_jd(case["jd_tt"])
    for name, ref in case["bodies"].items():
        trop = true_node_tropical(t) if name == "rahu" else tropical_longitude(t, name)
        lon = (trop - ay.lahiri_true(t)) % 360
        assert diff(lon, ref["longitude"]) < TOL, (name, (lon - ref["longitude"]) * 3600)
        if distance_to_sign_edge(ref["longitude"]) > 2 * ARCSEC:
            assert sign_index(lon) == sign_index(ref["longitude"]), name


@pytest.mark.parametrize("case", CASES, ids=ids)
def test_ayanamsa(case):
    require_coverage(case["jd_tt"])
    t = timescale().tt_jd(case["jd_tt"])
    assert diff(ay.lahiri_mean(t), case["ayanamsa_mean"]) < 0.01 * ARCSEC


@pytest.mark.parametrize("case", CASES, ids=ids)
def test_lagna(case):
    require_coverage(case["jd_tt"])
    t = timescale().ut1_jd(case["jd_ut"])
    lagna = (ascendant_tropical(t, case["latitude"], case["longitude"]) - ay.lahiri_true(t)) % 360
    # Outside 1850-2050 Swiss Ephemeris switches to a long-term sidereal-time
    # model, while we keep the IAU 2006 standard; the two differ by up to ~3"
    # there (0.2 s of birth time). Inside 1850-2050 we require 1".
    tol = TOL if 1850 <= case["utc"][0] <= 2050 else 5 * ARCSEC
    assert diff(lagna, case["lagna"]) < tol, (lagna - case["lagna"]) * 3600
    if distance_to_sign_edge(case["lagna"]) > 2 * ARCSEC:
        assert sign_index(lagna) == sign_index(case["lagna"])


PAST = [c for c in CASES if 1850 <= c["utc"][0] <= 2025]


@pytest.mark.parametrize("case", PAST, ids=ids)
def test_full_chart_from_utc(case):
    """End to end from the UTC birth moment, for past dates where Delta T is
    observed rather than predicted."""
    require_coverage(case["jd_tt"])
    y, mo, d, h, mi, s = case["utc"]
    t = skyfield_time(datetime(y, mo, d, h, mi, s, tzinfo=timezone.utc))
    chart = compute_positions_at(t, case["latitude"], case["longitude"])
    for name, ref in case["bodies"].items():
        b = chart.body(name)
        assert diff(b.longitude, ref["longitude"]) < TOL, (name, (b.longitude - ref["longitude"]) * 3600)
        tol_speed = 0.002 if name == "moon" else 0.0005
        assert abs(b.speed - ref["speed"]) < tol_speed, (name, b.speed, ref["speed"])
    # The lagna turns 15" per second of time. Swiss Ephemeris 2.10.03 (2022)
    # predicts UT1 for 2023-25, while Skyfield has the observed values; they
    # differ by up to 0.17 s, i.e. ~2.6". test_lagna checks 1" at equal UT1.
    assert diff(chart.lagna.longitude, case["lagna"]) < 3 * ARCSEC
    assert diff(chart.body("ketu").longitude, (case["bodies"]["rahu"]["longitude"] + 180) % 360) < TOL
