"""Fixed calculation settings. Every result carries these so a reading can be
reproduced exactly later."""

ENGINE_VERSION = "0.1.0"

SETTINGS = {
    "ephemeris": "NASA JPL DE440 (de440s.bsp) via Skyfield",
    "ayanamsa": "Lahiri (Chitra Paksha)",
    "node": "true",  # Rahu/Ketu = true (osculating) lunar node, decided by Pardhan 2026-12-23
    "positions": "apparent geocentric, true equinox and ecliptic of date",
    "zodiac": "sidereal",
}

# Lagna is not calculated inside the polar circles: there the ecliptic can lie
# along the horizon and the ascendant jumps or is undefined.
MAX_LAGNA_LATITUDE = 66.0
