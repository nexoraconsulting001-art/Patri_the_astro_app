"""Sidereal sign names and helpers."""

from __future__ import annotations

SIGNS = [
    ("mesha", "Aries"),
    ("vrishabha", "Taurus"),
    ("mithuna", "Gemini"),
    ("karka", "Cancer"),
    ("simha", "Leo"),
    ("kanya", "Virgo"),
    ("tula", "Libra"),
    ("vrishchika", "Scorpio"),
    ("dhanu", "Sagittarius"),
    ("makara", "Capricorn"),
    ("kumbha", "Aquarius"),
    ("meena", "Pisces"),
]


def norm360(x: float) -> float:
    x = x % 360.0
    return 0.0 if x == 360.0 else x


def sign_index(lon: float) -> int:
    return int(norm360(lon) // 30.0)


def degree_in_sign(lon: float) -> float:
    return norm360(lon) - 30.0 * sign_index(lon)


def distance_to_sign_edge(lon: float) -> float:
    d = degree_in_sign(lon)
    return min(d, 30.0 - d)
