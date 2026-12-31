import pytest

from patri_engine.ephemeris import coverage_jd


def require_coverage(jd):
    """Local runs may use a shorter JPL file (e.g. de421); CI always uses de440s,
    which covers every reference case, so nothing is skipped there."""
    start, end = coverage_jd()
    if not (start + 1 <= jd <= end - 1):
        pytest.skip("outside the local ephemeris file; covered in CI by de440s")
