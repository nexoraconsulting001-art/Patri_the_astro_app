"""Panchang checked against Swiss Ephemeris (36 days, 6 places, 1975-2035)
and against the classical naming rules."""

import json
from datetime import date, datetime, timezone
from pathlib import Path

import pytest

from coverage_helper import require_coverage
from patri_engine.ephemeris import timescale
from patri_engine.panchang import (
    RAHU_KAAL_PART, _span, compute_panchang, elongation, karana_name, moon_sidereal,
    sun_rise_set, tithi_name, yoga_angle,
)
from patri_engine.transits import saturn_ingresses, saturn_status

REF = json.loads((Path(__file__).parent / "reference" / "swisseph_reference.json").read_text())
DAYS = REF["panchang"]
SECONDS = 1 / 86400


def ids(c):
    return f"{c['place']}-{c['date']}"


@pytest.mark.parametrize("case", DAYS, ids=ids)
def test_sunrise_and_sunset(case):
    require_coverage(case["sunrise_jd_ut"] + 0.001)
    rise, sset = sun_rise_set(date.fromisoformat(case["date"]), case["tz"], case["latitude"], case["longitude"])
    # Swiss Ephemeris models refraction from temperature and pressure; we use
    # the standard fixed -0.8333 deg. They differ by up to ~25 s at higher
    # latitudes. Panchangs show sunrise to the minute.
    assert abs(rise.ut1 - case["sunrise_jd_ut"]) < 40 * SECONDS, (rise.ut1 - case["sunrise_jd_ut"]) * 86400
    assert abs(sset.ut1 - case["sunset_jd_ut"]) < 40 * SECONDS, (sset.ut1 - case["sunset_jd_ut"]) * 86400


@pytest.mark.parametrize("case", DAYS, ids=ids)
def test_elements_at_sunrise_and_end_times(case):
    require_coverage(case["sunrise_jd_ut"] + 3)
    t = timescale().ut1_jd(case["sunrise_jd_ut"])
    for fn, width, key in [
        (elongation, 12.0, "tithi"),
        (moon_sidereal, 360 / 27, "nakshatra"),
        (yoga_angle, 360 / 27, "yoga"),
    ]:
        i, _start, end = _span(fn, t, width)
        assert i == case[f"{key}_index"], key
        # Within 30 seconds; panchangs show minutes.
        assert abs(end.ut1 - case[f"{key}_end_jd_ut"]) < 30 * SECONDS, (key, (end.ut1 - case[f"{key}_end_jd_ut"]) * 86400)
    i, _s, _e = _span(elongation, t, 6.0)
    assert i == case["karana_index"]


def test_tithi_names():
    assert tithi_name(0) == ("shukla", "pratipada")
    assert tithi_name(10) == ("shukla", "ekadashi")
    assert tithi_name(14) == ("shukla", "purnima")
    assert tithi_name(15) == ("krishna", "pratipada")
    assert tithi_name(25) == ("krishna", "ekadashi")
    assert tithi_name(29) == ("krishna", "amavasya")


def test_karana_names():
    assert karana_name(0) == "kimstughna"
    assert [karana_name(i) for i in range(1, 8)] == ["bava", "balava", "kaulava", "taitila", "gara", "vanija", "vishti"]
    assert karana_name(28) == "vishti"  # first half of Shukla Purnima is Bhadra
    assert karana_name(56) == "vishti"
    assert [karana_name(i) for i in (57, 58, 59)] == ["shakuni", "chatushpada", "naga"]


def test_rahu_kaal_parts():
    # Mon 2nd, Tue 7th, Wed 5th, Thu 6th, Fri 4th, Sat 3rd, Sun 8th part of daytime.
    assert RAHU_KAAL_PART == {0: 2, 1: 7, 2: 5, 3: 6, 4: 4, 5: 3, 6: 8}


def test_panchang_output():
    p = compute_panchang(date(2026, 12, 23), "Asia/Kolkata", 28.6139, 77.2090)
    assert p.vara == "budhavara"
    assert p.abhijit_traditionally_avoided
    assert p.sunrise < p.rahu_kaal[0] < p.rahu_kaal[1] < p.sunset
    assert p.tithi.start < p.sunrise < p.tithi.end


def test_saturn_sign_changes_match_known_dates():
    # Sidereal (Lahiri) Saturn entered Makara on 24 Jan 2020 and Meena on
    # 29 Mar 2025, as published in Indian panchangs.
    changes = saturn_ingresses(datetime(2019, 6, 1, tzinfo=timezone.utc), datetime(2025, 12, 1, tzinfo=timezone.utc))
    by_sign = {}
    for t, s in changes:
        by_sign.setdefault(s, t)  # first entry; retrograde re-entries come later
    assert by_sign[9].date() == date(2020, 1, 24)
    assert by_sign[11].date() == date(2025, 3, 29)


def test_sade_sati_phases():
    assert saturn_status(9, 9).phase == "sade_sati_peak"
    assert saturn_status(8, 9).phase == "sade_sati_rising"
    assert saturn_status(10, 9).phase == "sade_sati_setting"
    assert saturn_status(0, 9).phase == "kantaka_dhaiya"
    assert saturn_status(4, 9).phase == "ashtama_dhaiya"
    assert saturn_status(2, 9).phase is None
