"""Loads Skyfield's time scale and the NASA JPL ephemeris file.

The ephemeris file (de440s.bsp, ~32 MB, covers 1849-12-26 to 2150-01-22) is not
committed. scripts/fetch_ephemeris.sh downloads it from JPL. Set
PATRI_EPHEMERIS to use another JPL file (tests may use de421.bsp).
"""

from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

from skyfield.api import Loader, load as _default_loader

DEFAULT_PATH = Path(__file__).resolve().parent.parent / "data" / "de440s.bsp"


class EphemerisMissing(RuntimeError):
    pass


class DateOutOfRange(ValueError):
    pass


@lru_cache(maxsize=1)
def timescale():
    # builtin=True: use the leap-second and Delta T tables shipped with
    # Skyfield, never download at runtime.
    return _default_loader.timescale(builtin=True)


def ephemeris_path() -> Path:
    return Path(os.environ.get("PATRI_EPHEMERIS", str(DEFAULT_PATH)))


@lru_cache(maxsize=1)
def ephemeris():
    path = ephemeris_path()
    if not path.is_file():
        raise EphemerisMissing(
            f"JPL ephemeris not found at {path}. Run engine/scripts/fetch_ephemeris.sh "
            "or set PATRI_EPHEMERIS."
        )
    loader = Loader(str(path.parent), verbose=False)
    return loader(path.name)


@lru_cache(maxsize=1)
def coverage_jd() -> tuple[float, float]:
    """(start, end) TDB Julian dates covered by every segment we use."""
    eph = ephemeris()
    starts, ends = [], []
    for seg in eph.segments:
        starts.append(seg.spk_segment.start_jd)
        ends.append(seg.spk_segment.end_jd)
    return max(starts), min(ends)


def check_in_range(t) -> None:
    start, end = coverage_jd()
    # one day margin for the speed calculation
    if not (start + 1 <= t.tdb <= end - 1):
        raise DateOutOfRange("date is outside the range covered by the ephemeris file")
