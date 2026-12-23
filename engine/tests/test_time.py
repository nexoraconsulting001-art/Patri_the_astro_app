from datetime import datetime, timezone

from patri_engine.chart import skyfield_time
from patri_engine.timeconv import local_to_utc


def test_india_standard_time():
    wt = local_to_utc(datetime(1990, 5, 17, 10, 0), "Asia/Kolkata")
    assert wt.utc == datetime(1990, 5, 17, 4, 30, tzinfo=timezone.utc)
    assert wt.utc_offset_hours == 5.5


def test_india_wartime_clock_1943():
    # IANA: Asia/Kolkata was UTC+6:30 from 1942-09-01 to 1945-10-15.
    wt = local_to_utc(datetime(1943, 3, 1, 6, 30), "Asia/Kolkata")
    assert wt.utc_offset_hours == 6.5
    assert wt.utc == datetime(1943, 3, 1, 0, 0, tzinfo=timezone.utc)


def test_us_daylight_saving():
    assert local_to_utc(datetime(1990, 7, 4, 12, 0), "America/New_York").utc_offset_hours == -4
    assert local_to_utc(datetime(1990, 1, 4, 12, 0), "America/New_York").utc_offset_hours == -5


def test_british_standard_time_1969():
    # The UK kept UTC+1 all year from 1968-10-27 to 1971-10-31.
    assert local_to_utc(datetime(1969, 12, 25, 12, 0), "Europe/London").utc_offset_hours == 1


def test_nonexistent_and_ambiguous_times_are_flagged():
    skipped = local_to_utc(datetime(2021, 3, 14, 2, 30), "America/New_York")
    assert skipped.nonexistent and not skipped.ambiguous
    repeated = local_to_utc(datetime(2021, 11, 7, 1, 30), "America/New_York")
    assert repeated.ambiguous and not repeated.nonexistent
    assert repeated.utc == datetime(2021, 11, 7, 5, 30, tzinfo=timezone.utc)  # first (EDT) occurrence


def test_pre_1972_clock_time_is_ut1():
    t = skyfield_time(datetime(1947, 8, 14, 18, 30, tzinfo=timezone.utc))
    assert abs(t.ut1 - 2432412.2708333335) < 1e-9


def test_post_1972_uses_utc_with_leap_seconds():
    t = skyfield_time(datetime(2000, 1, 1, 12, 0, tzinfo=timezone.utc))
    # TT - UTC was 64.184 s in 2000 (32 leap seconds + 32.184 s)
    assert abs((t.tt - 2451545.0) * 86400 - 64.184) < 1e-3
