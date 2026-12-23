import os

import pytest

from patri_engine.ephemeris import EphemerisMissing, coverage_jd, ephemeris, ephemeris_path


def pytest_sessionstart(session):
    try:
        ephemeris()
    except EphemerisMissing as exc:  # fail loudly: never skip accuracy tests
        raise pytest.UsageError(str(exc))
    if os.environ.get("CI") and ephemeris_path().name != "de440s.bsp":
        raise pytest.UsageError("CI must run the accuracy tests on de440s.bsp")
    print(f"\nephemeris: {ephemeris_path()}")


def require_coverage(jd):
    """Local runs may use a shorter JPL file (e.g. de421); CI always uses de440s,
    which covers every reference case, so nothing is skipped there."""
    start, end = coverage_jd()
    if not (start + 1 <= jd <= end - 1):
        pytest.skip("outside the local ephemeris file; covered in CI by de440s")
