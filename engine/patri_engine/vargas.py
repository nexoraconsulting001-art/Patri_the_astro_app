"""Divisional charts (BPHS ch. 6)."""

from __future__ import annotations

from .zodiac import degree_in_sign, norm360, sign_index


def navamsa_sign(lon: float) -> int:
    """D9. Each sign has nine parts of 3 deg 20 min. Movable signs start
    from themselves, fixed signs from the 9th, dual signs from the 5th, which
    is the same as counting navamsas continuously from 0 Aries."""
    return int(norm360(lon) * 9 // 30) % 12


def dasamsa_sign(lon: float) -> int:
    """D10. Ten parts of 3 deg; odd signs start from themselves, even signs
    from the 9th sign from them."""
    s = sign_index(lon)
    part = min(int(degree_in_sign(lon) // 3.0), 9)
    start = s if s % 2 == 0 else (s + 8) % 12  # index 0 (Aries) is an odd sign
    return (start + part) % 12
