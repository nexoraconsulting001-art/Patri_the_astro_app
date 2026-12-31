from datetime import date, datetime, time, timezone

import pytest

from patri_engine import BirthInput, compute_birth_chart, compute_positions_at
from patri_engine.chart import skyfield_time
from patri_engine.ephemeris import DateOutOfRange, timescale
from patri_engine.lagna import LagnaUndefined

DELHI = dict(tz="Asia/Kolkata", latitude=28.6139, longitude=77.2090)


def test_chart_carries_version_and_settings():
    c = compute_birth_chart(BirthInput(date(1990, 5, 17), time(10, 0), **DELHI))
    assert c.engine_version
    assert c.settings["node"] == "true"
    assert c.settings["ayanamsa"].startswith("Lahiri")
    assert [b.name for b in c.bodies] == [
        "sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "rahu", "ketu",
    ]
    d = c.to_dict()
    assert d["lagna"]["sign_name"] in {"mesha", "vrishabha", "mithuna", "karka", "simha", "kanya",
                                       "tula", "vrishchika", "dhanu", "makara", "kumbha", "meena"}


def test_ketu_is_opposite_rahu():
    c = compute_birth_chart(BirthInput(date(2001, 1, 1), time(6, 0), **DELHI))
    r, k = c.body("rahu").longitude, c.body("ketu").longitude
    assert abs(((k - r) % 360) - 180) < 1e-9


def test_sun_and_moon_never_retrograde():
    c = compute_birth_chart(BirthInput(date(1985, 3, 3), time(14, 45), **DELHI))
    assert not c.body("sun").retrograde and not c.body("moon").retrograde


def test_polar_latitude_has_no_lagna():
    with pytest.raises(LagnaUndefined):
        compute_birth_chart(BirthInput(date(1990, 1, 1), time(12, 0), "Europe/Oslo", 69.65, 18.96))


def test_transits_without_place_have_no_lagna():
    t = skyfield_time(datetime(2026, 12, 23, 0, 30, tzinfo=timezone.utc))
    c = compute_positions_at(t)
    assert c.lagna is None and len(c.bodies) == 9


def test_dates_outside_ephemeris_are_refused():
    t = timescale().utc(1700, 1, 1)
    with pytest.raises(DateOutOfRange):
        compute_positions_at(t)


def test_warnings():
    c = compute_birth_chart(BirthInput(date(1950, 6, 1), time(23, 50), **DELHI))
    assert "birth_near_midnight" in c.warnings
    assert "india_pre_1956_local_time" in c.warnings
    dst = compute_birth_chart(BirthInput(date(2021, 11, 7), time(1, 30), "America/New_York", 40.71, -74.0))
    assert "time_ambiguous_dst" in dst.warnings
