"""Patri calculation engine.

Step 1: birth time to world time, sidereal planet positions (Skyfield + NASA JPL
DE440), Lahiri ayanamsa, true-node Rahu/Ketu and the lagna (ascendant).
Step 2: kundli (houses, nakshatra, dignity, combustion, D9, D10) and
Vimshottari dasha.
Step 3: panchang and transits (Sade Sati, dhaiya).
Step 4: yogas, doshas and Ashtakoota matching.
Step 5: facts and the rules library.
Step 6: AI layer (Claude) with a grounding checker and template fallback.
Step 8: launch verse library (50 verses).
Step 9: Aaj ka Rashifal (daily reading).
Step 10: HTTP API for the app (patri_engine.api).
Step 11: free calculators (patri_engine.calculators, POST /api/calc/{slug}).
"""

from .chart import BirthInput, compute_birth_chart, compute_positions_at
from .kundli import compute_kundli
from .ai import ask
from .facts import all_facts
from .milan import ashtakoota
from .rules import load_rules, match
from .verses import for_areas, load_verses
from .panchang import compute_panchang
from .rashifal import aaj_ka_rashifal
from .yogas import find_yogas, kaal_sarp, manglik
from .settings import ENGINE_VERSION, SETTINGS

__all__ = [
    "BirthInput",
    "compute_birth_chart",
    "compute_positions_at",
    "compute_kundli",
    "compute_panchang",
    "aaj_ka_rashifal",
    "ashtakoota",
    "all_facts",
    "ask",
    "load_rules",
    "match",
    "load_verses",
    "for_areas",
    "find_yogas",
    "manglik",
    "kaal_sarp",
    "ENGINE_VERSION",
    "SETTINGS",
]
