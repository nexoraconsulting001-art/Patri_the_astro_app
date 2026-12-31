import os

import pytest

from patri_engine.ephemeris import EphemerisMissing, ephemeris, ephemeris_path


def pytest_sessionstart(session):
    try:
        ephemeris()
    except EphemerisMissing as exc:  # fail loudly: never skip accuracy tests
        raise pytest.UsageError(str(exc))
    if os.environ.get("CI") and ephemeris_path().name != "de440s.bsp":
        raise pytest.UsageError("CI must run the accuracy tests on de440s.bsp")
    print(f"\nephemeris: {ephemeris_path()}")
