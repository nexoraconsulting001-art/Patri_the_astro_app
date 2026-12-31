"""Fixed calculation settings. Every result carries these so a reading can be
reproduced exactly later."""

ENGINE_VERSION = "0.10.0"

SETTINGS = {
    "ephemeris": "NASA JPL DE440 (de440s.bsp) via Skyfield",
    "ayanamsa": "Lahiri (Chitra Paksha)",
    "node": "true",  # Rahu/Ketu = true (osculating) lunar node, decided by Pardhan 2026-12-23
    "positions": "apparent geocentric, true equinox and ecliptic of date",
    "zodiac": "sidereal",
    "houses": "whole sign",
    "dasha": "Vimshottari",
    # Length of a dasha year in days. 365.25 (Julian year) is the common
    # software default; the value is recorded so readings can be reproduced.
    "dasha_year_days": 365.25,
    "combustion": "Surya Siddhanta orbs",
    "sunrise": "upper limb on the horizon with standard refraction (-0.8333 deg)",
    "vara": "sunrise to sunrise",
    "milan": "Ashtakoota, North Indian tables (saravali.de); vashya, yoni 1-3 and mixed gana scores unverified",
    "manglik": "Mars in 1, 2, 4, 7, 8, 12 from lagna or Moon",
    "sade_sati": "Saturn in 12th, 1st, 2nd from natal Moon sign; dhaiya in 4th and 8th",
}

# Lagna is not calculated inside the polar circles: there the ecliptic can lie
# along the horizon and the ascendant jumps or is undefined.
MAX_LAGNA_LATITUDE = 66.0
