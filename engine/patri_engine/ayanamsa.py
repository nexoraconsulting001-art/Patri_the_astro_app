"""Lahiri (Chitra Paksha) ayanamsa.

Defined by its value at a reference epoch and carried to any date by
precessing the reference equinox (IAU 2006 precession, via Skyfield) and
measuring its longitude on the mean ecliptic of date.

The anchor is 1956-09-22 0h TT. Its value follows the Indian Astronomical
Ephemeris definition as implemented in Swiss Ephemeris 2.10 (SE_SIDM_LAHIRI,
which includes a small precession-model offset), so our numbers agree with
Jagannatha Hora, Drik Panchang and other Swiss-Ephemeris-based software.
The test suite checks this to within 0.01 arc-second over 1850-2150.
"""

from __future__ import annotations

import math

import numpy as np
from skyfield.nutationlib import iau2000a_radians, mean_obliquity
from skyfield.precessionlib import compute_precession

LAHIRI_T0_JD_TT = 2435553.5  # 1956-09-22 00:00 TT
LAHIRI_AT_T0_DEG = 23.245560954594623

_ARCSEC = math.pi / 180 / 3600
_R0 = compute_precession(LAHIRI_T0_JD_TT)
_EQUINOX_T0_IN_J2000 = _R0.T @ np.array([1.0, 0.0, 0.0])


def lahiri_mean(t) -> float:
    """Mean Lahiri ayanamsa in degrees (no nutation)."""
    w = compute_precession(t.tdb) @ _EQUINOX_T0_IN_J2000
    eps = mean_obliquity(t.tdb) * _ARCSEC
    y = w[1] * math.cos(eps) + w[2] * math.sin(eps)
    return LAHIRI_AT_T0_DEG + math.degrees(math.atan2(y, w[0]))


def nutation_in_longitude_deg(t) -> float:
    dpsi, _ = iau2000a_radians(t)
    return math.degrees(float(dpsi))


def lahiri_true(t) -> float:
    """Lahiri ayanamsa including nutation. Subtract this from an apparent
    longitude on the true equinox of date to get the sidereal longitude."""
    return lahiri_mean(t) + nutation_in_longitude_deg(t)
