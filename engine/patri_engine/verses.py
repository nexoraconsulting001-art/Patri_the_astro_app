"""The launch verse library: 25 Bhagavad Gita + 25 Valmiki Ramayana verses.

Sanskrit is the critical-edition text, compared letter by letter with two more,
independent editions by scripts/check_verses.py (report in tests/reference/).
Meanings are our own English, written from the Sanskrit and compared with
published translations for accuracy; no wording is taken from them. A verse is
`checked` only with 3 editions and 3 translations compared; others are never served.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from .rules import BANNED, LIFE_AREAS

VERSES_PATH = Path(__file__).resolve().parent / "data" / "verses.json"
BOOKS = {"bhagavad_gita", "valmiki_ramayana"}


@dataclass(frozen=True)
class Verse:
    id: str
    book: str
    ref: str
    ref_vulgate: str | None
    speaker: str | None
    devanagari: str
    iast: str
    meaning_en: str
    themes: tuple[str, ...]
    areas: tuple[str, ...]
    sources: tuple[dict, ...]
    checked: bool
    notes: str
    meaning_hi: str = ""

    @property
    def citation(self) -> str:
        if self.book == "bhagavad_gita":
            return f"Bhagavad Gita {self.ref}"
        alt = f" (vulgate {self.ref_vulgate})" if self.ref_vulgate and self.ref_vulgate != self.ref else ""
        return f"Valmiki Ramayana {self.ref}{alt}"


class VerseError(ValueError):
    pass


def validate(raw: list[dict]) -> list[Verse]:
    seen: set[str] = set()
    out = []
    for r in raw:
        vid = r.get("id", "?")
        if vid in seen:
            raise VerseError(f"duplicate id {vid}")
        seen.add(vid)
        if r.get("book") not in BOOKS:
            raise VerseError(f"{vid}: unknown book")
        for f in ("ref", "devanagari", "iast", "meaning_en"):
            if not r.get(f):
                raise VerseError(f"{vid}: missing {f}")
        if not set(r.get("areas", [])) <= LIFE_AREAS or not r.get("areas"):
            raise VerseError(f"{vid}: bad areas")
        if BANNED.search(r["meaning_en"]):
            raise VerseError(f"{vid}: banned wording in meaning")
        hi = r.get("meaning_hi", "")
        if r.get("checked") and not hi:
            raise VerseError(f"{vid}: checked verse needs a Hindi meaning")
        if re.search(r"[A-Za-z]", hi):
            raise VerseError(f"{vid}: Hindi meaning must be in Devanagari")
        roles = [s.get("role") for s in r.get("sources", [])]
        if roles.count("primary") != 1 or roles.count("witness") < 2:
            raise VerseError(f"{vid}: needs a primary and two witness editions")
        out.append(Verse(vid, r["book"], r["ref"], r.get("ref_vulgate"), r.get("speaker"), r["devanagari"],
                         r["iast"], r["meaning_en"], tuple(r.get("themes", [])), tuple(r["areas"]),
                         tuple(r["sources"]), bool(r.get("checked")), r.get("notes", ""), hi))
    return out


@lru_cache(maxsize=1)
def load_verses() -> tuple[Verse, ...]:
    return tuple(validate(json.loads(VERSES_PATH.read_text(encoding="utf-8"))))


def for_areas(areas, book: str | None = None, checked_only: bool = True) -> list[Verse]:
    """Verses touching any of the given life areas, most matching areas first."""
    want = set(areas)
    hits = [v for v in load_verses() if (not checked_only or v.checked) and (book is None or v.book == book)
            and want & set(v.areas)]
    return sorted(hits, key=lambda v: (-len(want & set(v.areas)), v.id))
