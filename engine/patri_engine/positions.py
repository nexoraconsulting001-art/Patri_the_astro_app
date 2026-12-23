"""Apparent geocentric tropical longitudes from the JPL ephemeris, the true
lunar node, and conversion to sidereal."""

from __future__ import annotations

import math

import numpy as np
from skyfield.framelib import ecliptic_frame

from .ephemeris import ephemeris

# Name used in the app -> JPL target. Barycentres are used for the outer
# planets (the difference from the planet centre is far below 0.01").
BODIES = {
    "sun": "sun",
    "moon": "moon",
    "mercury": "mercury",
    "venus": "venus",
    "mars": "mars barycenter",
    "jupiter": "jupiter barycenter",
    "saturn": "saturn barycenter",
}


def tropical_longitude(t, body: str) -> float:
    """Apparent geocentric ecliptic longitude (true equinox of date), degrees.
    Includes light time, aberration and light deflection."""
    eph = ephemeris()
    earth = eph["earth"]
    _lat, lon, _dist = earth.at(t).observe(eph[BODIES[body]]).apparent().frame_latlon(ecliptic_frame)
    return float(lon.degrees) % 360.0


def true_node_tropical(t) -> float:
    """True (osculating) ascending lunar node = Rahu, tropical, degrees.

    Computed from the Moon's geocentric position and velocity rotated into
    the true ecliptic of date: the node is where the instantaneous orbital
    plane (normal h = r x v) crosses the ecliptic.
    """
    eph = ephemeris()
    g = (eph["moon"] - eph["earth"]).at(t)
    rot = ecliptic_frame.rotation_at(t)
    r = rot @ g.position.au
    v = rot @ g.velocity.au_per_d
    h = np.cross(r, v)
    return math.degrees(math.atan2(h[0], -h[1])) % 360.0
