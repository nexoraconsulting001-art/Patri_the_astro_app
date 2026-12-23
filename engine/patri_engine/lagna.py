"""Lagna (ascendant): the ecliptic point rising on the eastern horizon."""

from __future__ import annotations

import math

from skyfield.nutationlib import iau2000a_radians, mean_obliquity

from .settings import MAX_LAGNA_LATITUDE

_ARCSEC = math.pi / 180 / 3600


class LagnaUndefined(ValueError):
    pass


def ascendant_tropical(t, latitude: float, longitude_east: float) -> float:
    """Tropical ascendant in degrees, using apparent sidereal time and the
    true obliquity of date (same convention as the planet positions)."""
    if abs(latitude) > MAX_LAGNA_LATITUDE:
        raise LagnaUndefined(
            f"lagna is not calculated beyond {MAX_LAGNA_LATITUDE} degrees latitude"
        )
    _dpsi, deps = iau2000a_radians(t)
    eps = mean_obliquity(t.tdb) * _ARCSEC + float(deps)
    ramc = math.radians((t.gast * 15.0 + longitude_east) % 360.0)
    phi = math.radians(latitude)
    asc = math.atan2(
        math.cos(ramc),
        -(math.sin(ramc) * math.cos(eps) + math.tan(phi) * math.sin(eps)),
    )
    return math.degrees(asc) % 360.0
