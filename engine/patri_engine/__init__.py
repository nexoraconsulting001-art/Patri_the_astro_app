"""Patri calculation engine.

Step 1: birth time to world time, sidereal planet positions (Skyfield + NASA JPL
DE440), Lahiri ayanamsa, true-node Rahu/Ketu and the lagna (ascendant).
Step 2: kundli (houses, nakshatra, dignity, combustion, D9, D10) and
Vimshottari dasha.
Step 3: panchang and transits (Sade Sati, dhaiya).
Step 4: yogas, doshas and Ashtakoota matching.
Step 5: facts and the rules library.
Step 6: AI layer (Claude) with a grounding checker and template fallback.
"""

from .chart import BirthInput, compute_birth_chart, compute_positions_at
from .kundli import compute_kundli
from .ai import ask
from .facts import all_facts
from .milan import ashtakoota
from .rules import load_rules, match
from .panchang import compute_panchang
from .yogas import find_yogas, kaal_sarp, manglik
from .settings import ENGINE_VERSION, SETTINGS

__all__ = [
    "BirthInput",
    "compute_birth_chart",
    "compute_positions_at",
    "compute_kundli",
    "compute_panchang",
    "ashtakoota",
    "all_facts",
    "ask",
    "load_rules",
    "match",
    "find_yogas",
    "manglik",
    "kaal_sarp",
    "ENGINE_VERSION",
    "SETTINGS",
]
