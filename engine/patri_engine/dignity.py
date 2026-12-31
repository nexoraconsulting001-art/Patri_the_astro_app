"""Planetary dignity, combustion and natural friendship, as given in
Brihat Parashara Hora Shastra (BPHS) and Surya Siddhanta.

Sign indexes: 0 = Mesha (Aries) ... 11 = Meena (Pisces).
Rahu and Ketu get no dignity or friendship here because the classical
sources and later traditions disagree on them.
"""

from __future__ import annotations

from .zodiac import degree_in_sign, sign_index

GRAHAS = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn"]

# Exaltation sign and deepest-exaltation degree (BPHS ch. 3).
EXALTATION = {
    "sun": (0, 10.0),
    "moon": (1, 3.0),
    "mars": (9, 28.0),
    "mercury": (5, 15.0),
    "jupiter": (3, 5.0),
    "venus": (11, 27.0),
    "saturn": (6, 20.0),
}

OWN_SIGNS = {
    "sun": {4},
    "moon": {3},
    "mars": {0, 7},
    "mercury": {2, 5},
    "jupiter": {8, 11},
    "venus": {1, 6},
    "saturn": {9, 10},
}

# Moolatrikona sign and degree range [from, to) (BPHS ch. 3).
MOOLATRIKONA = {
    "sun": (4, 0.0, 20.0),
    "moon": (1, 3.0, 30.0),
    "mars": (0, 0.0, 12.0),
    "mercury": (5, 15.0, 20.0),
    "jupiter": (8, 0.0, 10.0),
    "venus": (6, 0.0, 15.0),
    "saturn": (10, 0.0, 20.0),
}

# Where BPHS splits the exaltation sign itself (Moon in Taurus, Mercury in
# Virgo), exaltation covers only the degrees up to the deepest point.
SPLIT_EXALTATION_LIMIT = {"moon": 3.0, "mercury": 15.0}

# Combustion orbs in degrees from the Sun (Surya Siddhanta); smaller orb
# applies when the planet is retrograde.
COMBUSTION_ORB = {
    "moon": (12.0, 12.0),
    "mars": (17.0, 17.0),
    "mercury": (14.0, 12.0),
    "jupiter": (11.0, 11.0),
    "venus": (10.0, 8.0),
    "saturn": (15.0, 15.0),
}

# Naisargika (natural) relationships, BPHS ch. 3.
FRIENDS = {
    "sun": {"moon", "mars", "jupiter"},
    "moon": {"sun", "mercury"},
    "mars": {"sun", "moon", "jupiter"},
    "mercury": {"sun", "venus"},
    "jupiter": {"sun", "moon", "mars"},
    "venus": {"mercury", "saturn"},
    "saturn": {"mercury", "venus"},
}
ENEMIES = {
    "sun": {"venus", "saturn"},
    "moon": set(),
    "mars": {"mercury"},
    "mercury": {"moon"},
    "jupiter": {"mercury", "venus"},
    "venus": {"sun", "moon"},
    "saturn": {"sun", "moon", "mars"},
}

SIGN_LORDS = ["mars", "venus", "mercury", "moon", "sun", "mercury",
              "venus", "mars", "jupiter", "saturn", "saturn", "jupiter"]


def dignity(planet: str, lon: float) -> str | None:
    """One of exalted, moolatrikona, own, debilitated, or None (other sign).
    Rahu/Ketu: None."""
    if planet not in EXALTATION:
        return None
    s = sign_index(lon)
    d = degree_in_sign(lon)
    ex_sign, _ = EXALTATION[planet]
    if s == ex_sign:
        limit = SPLIT_EXALTATION_LIMIT.get(planet)
        if limit is None or d < limit:
            return "exalted"
    mt_sign, lo, hi = MOOLATRIKONA[planet]
    if s == mt_sign and lo <= d < hi:
        return "moolatrikona"
    if s in OWN_SIGNS[planet]:
        return "own"
    if s == (ex_sign + 6) % 12:
        return "debilitated"
    return None


def relationship(planet: str, other: str) -> str | None:
    """Natural relationship of `planet` towards `other`: friend, neutral, enemy."""
    if planet not in FRIENDS or other not in FRIENDS or planet == other:
        return None
    if other in FRIENDS[planet]:
        return "friend"
    if other in ENEMIES[planet]:
        return "enemy"
    return "neutral"


def is_combust(planet: str, lon: float, sun_lon: float, retrograde: bool) -> bool:
    if planet not in COMBUSTION_ORB:
        return False
    direct, retro = COMBUSTION_ORB[planet]
    orb = retro if retrograde else direct
    sep = abs(((lon - sun_lon + 180.0) % 360.0) - 180.0)
    return sep < orb
