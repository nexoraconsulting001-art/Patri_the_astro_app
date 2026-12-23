"""Step 2 rules checked against hand-worked values from BPHS definitions."""

from datetime import date, datetime, time, timedelta, timezone

import pytest

from patri_engine import BirthInput, compute_kundli
from patri_engine.dasha import (
    TOTAL_YEARS, YEAR_DAYS, YEARS, balance_at_birth, current_periods, mahadashas, pratyantardashas,
)
from patri_engine.dignity import dignity, is_combust, relationship
from patri_engine.kundli import house_from
from patri_engine.nakshatra import DASHA_ORDER, nakshatra_of
from patri_engine.vargas import dasamsa_sign, navamsa_sign

SPAN = 360 / 27


@pytest.mark.parametrize(
    "lon,name,pada,lord",
    [
        (0.0, "ashwini", 1, "ketu"),
        (3.34, "ashwini", 2, "ketu"),
        (SPAN + 1e-9, "bharani", 1, "venus"),
        (40.0, "rohini", 1, "moon"),
        (46.67, "rohini", 3, "moon"),
        (120.0, "magha", 1, "ketu"),
        (180.0, "chitra", 3, "mars"),
        (240.0, "mula", 1, "ketu"),
        (359.99, "revati", 4, "mercury"),
    ],
)
def test_nakshatra(lon, name, pada, lord):
    n = nakshatra_of(lon)
    assert (n.name, n.pada, n.lord) == (name, pada, lord)


def test_nakshatra_lords_repeat_every_nine():
    assert [nakshatra_of(i * SPAN + 1).lord for i in range(27)] == DASHA_ORDER * 3


@pytest.mark.parametrize(
    "planet,lon,expected",
    [
        ("sun", 10.0, "exalted"),
        ("sun", 190.0, "debilitated"),
        ("sun", 125.0, "moolatrikona"),  # Leo 5
        ("sun", 145.0, "own"),  # Leo 25
        ("sun", 60.0, None),
        ("moon", 31.0, "exalted"),  # Taurus 1
        ("moon", 40.0, "moolatrikona"),  # Taurus 10
        ("moon", 100.0, "own"),  # Cancer
        ("moon", 211.0, "debilitated"),  # Scorpio
        ("mars", 5.0, "moolatrikona"),  # Aries 5
        ("mars", 25.0, "own"),  # Aries 25
        ("mars", 298.0, "exalted"),  # Capricorn
        ("mars", 100.0, "debilitated"),  # Cancer
        ("mercury", 160.0, "exalted"),  # Virgo 10
        ("mercury", 167.0, "moolatrikona"),  # Virgo 17
        ("mercury", 175.0, "own"),  # Virgo 25
        ("mercury", 340.0, "debilitated"),  # Pisces
        ("jupiter", 95.0, "exalted"),  # Cancer
        ("jupiter", 245.0, "moolatrikona"),  # Sagittarius 5
        ("jupiter", 255.0, "own"),  # Sagittarius 15
        ("jupiter", 280.0, "debilitated"),  # Capricorn
        ("venus", 350.0, "exalted"),  # Pisces
        ("venus", 190.0, "moolatrikona"),  # Libra 10
        ("venus", 40.0, "own"),  # Taurus
        ("venus", 160.0, "debilitated"),  # Virgo
        ("saturn", 200.0, "exalted"),  # Libra
        ("saturn", 305.0, "moolatrikona"),  # Aquarius 5
        ("saturn", 280.0, "own"),  # Capricorn
        ("saturn", 10.0, "debilitated"),  # Aries
        ("rahu", 50.0, None),
        ("ketu", 230.0, None),
    ],
)
def test_dignity(planet, lon, expected):
    assert dignity(planet, lon) == expected


def test_combustion_orbs():
    assert is_combust("venus", 109.0, 100.0, retrograde=False)  # 9 < 10
    assert not is_combust("venus", 109.0, 100.0, retrograde=True)  # 9 > 8
    assert is_combust("mercury", 355.0, 7.0, retrograde=False)  # 12 across 0 Aries
    assert not is_combust("mars", 18.0, 0.0, retrograde=False)
    assert not is_combust("rahu", 1.0, 0.0, retrograde=True)


def test_natural_relationships_are_not_symmetric():
    assert relationship("moon", "mercury") == "friend"
    assert relationship("mercury", "moon") == "enemy"
    assert relationship("sun", "mercury") == "neutral"
    assert relationship("saturn", "mars") == "enemy"
    assert relationship("rahu", "sun") is None


@pytest.mark.parametrize(
    "lon,d9",
    [(0.0, 0), (29.99, 8), (30.0, 9), (60.0, 6), (90.0, 3), (125.0, 1), (359.99, 11)],
)
def test_navamsa(lon, d9):
    # Movable signs start from themselves, fixed from the 9th, dual from the 5th.
    assert navamsa_sign(lon) == d9


@pytest.mark.parametrize(
    "lon,d10",
    [(0.0, 0), (29.9, 9), (30.0, 9), (59.9, 6), (60.0, 2), (95.0, 0)],
)
def test_dasamsa(lon, d10):
    # Odd signs start from themselves, even signs from the 9th.
    assert dasamsa_sign(lon) == d10


def test_house_counting():
    assert house_from(3, 3) == 1
    assert house_from(1, 3) == 11
    assert house_from(2, 11) == 4


def test_dasha_balance():
    assert balance_at_birth(0.0).lord == "ketu"
    assert balance_at_birth(0.0).years_remaining == pytest.approx(7.0)
    mid_rohini = 40.0 + SPAN / 2
    b = balance_at_birth(mid_rohini)
    assert b.lord == "moon" and b.years_remaining == pytest.approx(5.0)


def test_dasha_timeline_structure():
    birth = datetime(1990, 5, 17, 4, 30, tzinfo=timezone.utc)
    mds = mahadashas(294.67, birth)
    assert [m.lord for m in mds] == ["mars", "rahu", "jupiter", "saturn", "mercury", "ketu", "venus", "sun", "moon"]
    assert mds[0].start < birth < mds[0].end
    assert mds[-1].end - mds[0].start == timedelta(days=TOTAL_YEARS * YEAR_DAYS)
    for md in mds:
        assert md.end - md.start == timedelta(days=YEARS[md.lord] * YEAR_DAYS)
        assert [a.lord for a in md.sub][0] == md.lord
        assert md.sub[0].start == md.start and md.sub[-1].end == md.end
        first = md.sub[0]
        expected = timedelta(days=YEARS[md.lord] * YEARS[md.lord] / TOTAL_YEARS * YEAR_DAYS)
        assert abs((first.end - first.start) - expected) < timedelta(seconds=1)
        pds = pratyantardashas(first)
        assert pds[0].lord == first.lord and pds[-1].end == first.end
    now = datetime(2026, 12, 23, tzinfo=timezone.utc)
    md, ad, pd = current_periods(mds, now)
    assert md.contains(now) and ad.contains(now) and pd.contains(now)


def test_full_kundli_hand_checked():
    # 17 May 1990, 10:00 IST, New Delhi. Values worked by hand from the
    # positions (checked against Swiss Ephemeris in test_reference).
    k = compute_kundli(BirthInput(date(1990, 5, 17), time(10, 0), "Asia/Kolkata", 28.61, 77.21))
    assert k.chart.lagna.sign_name == "karka"
    moon = k.graha("moon")
    assert (moon.sign_name, moon.nakshatra, moon.nakshatra_pada, moon.house, moon.house_from_moon) == (
        "makara", "dhanishta", 1, 7, 1,
    )
    assert k.graha("sun").house == 11
    assert k.graha("venus").dignity == "exalted"
    assert k.graha("saturn").dignity == "own"
    assert k.dasha_balance.lord == "mars"
    assert k.dasha_balance.years_remaining == pytest.approx(6.30, abs=0.01)
    for g in k.grahas:
        assert g.house == house_from(g.sign, k.chart.lagna.sign)
    md, ad, _pd = k.current_dasha(datetime(2026, 12, 23, tzinfo=timezone.utc))
    assert (md.lord, ad.lord) == ("jupiter", "moon")
