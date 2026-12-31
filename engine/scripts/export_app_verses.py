"""Write the app's verse library (src/data/verses.generated.json) from the engine's.

The engine's data/verses.json is the one source of truth. This turns each
checked verse into the app's Verse shape (src/domain/types.ts): citation,
own meanings in English and Hindi, what it was compared with, and tags in the
app's vocabulary. Run from engine/:  python scripts/export_app_verses.py
A test fails if the committed file is out of date.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from patri_engine.verses import load_verses  # noqa: E402

OUT = ROOT.parent / "src" / "data" / "verses.generated.json"
REPORT = ROOT / "tests" / "reference" / "verse_check.json"
CHECKED_AT = "2026-12-23"

NAMES = {
    "Krishna": ("Shri Krishna", "श्रीकृष्ण"), "Arjuna": ("Arjuna", "अर्जुन"), "Rama": ("Shri Ram", "श्रीराम"),
    "Lakshmana": ("Lakshman", "लक्ष्मण"), "Sita": ("Sita", "सीता"), "Sugriva": ("Sugriva", "सुग्रीव"),
    "Vali": ("Vali", "वाली"), "Jabali": ("Jabali", "जाबालि"), "Kausalya": ("Kausalya", "कौसल्या"),
    "Dasharatha": ("King Dasharatha", "राजा दशरथ"), "Narada": ("Narada", "नारद"), "Valmiki": ("Valmiki", "वाल्मीकि"),
    "Trishanku": ("Trishanku", "त्रिशंकु"), "Vishvamitra": ("Vishvamitra", "विश्वामित्र"),
    "Narrator": ("Valmiki (narrator)", "वाल्मीकि (कथावाचक)"),
}
# Who Dasharatha speaks to in 2.57.4 (CE) is Kausalya.
ADDRESSEE_FIX = {"valmiki.2.57.4": "Kausalya"}

# Engine life areas -> the app's question areas (career, money, marriage, family, health, peace,
# education, property). App tags say which questions a verse may answer, not what it is about:
# relationship verses (kind speech, trust, loyalty) suit marriage questions, wellbeing verses
# (steadiness in hardship, moderation) suit health worries, money verses suit property questions.
AREA = {"career": ["career"], "money": ["money", "property"], "family": ["family"], "education": ["education"],
        "relationships": ["family", "marriage"], "self": ["peace"], "wellbeing": ["peace", "health"],
        "spirituality": ["peace"]}

SITUATION = {
    "grief": ["loss", "low"], "impermanence": ["loss"], "resilience": ["low"], "courage": ["low"],
    "patience": ["impatient"], "steadiness": ["anxious"], "calm": ["anxious"], "equanimity": ["anxious"],
    "detachment": ["anxious"], "peace": ["anxious"], "anger": ["conflict"], "kindness": ["conflict"],
    "trust": ["conflict"], "self_control": ["tempted"], "discipline": ["tempted"], "balance": ["tempted"],
    "effort": ["stuck"], "self_reliance": ["stuck"], "skill": ["stuck"], "karma": ["stuck"],
    "duty": ["confused"], "dharma": ["confused"], "knowledge": ["confused"], "self_knowledge": ["confused"],
    "truth": ["tempted"], "honesty": ["tempted"], "integrity": ["tempted"], "promise": ["conflict"],
    "family": ["conflict"], "character": ["confused"], "virtue": ["confused"], "devotion": ["low"],
    "focus": ["stuck"], "contentment": ["anxious"], "leadership": ["confused"], "example": ["confused"],
    "responsibility": ["confused"], "spiritual_growth": ["confused"],
}
TRIGGER = {
    "patience": ["sade-sati", "saturn-dasha"], "steadiness": ["sade-sati", "saturn-dasha"],
    "resilience": ["sade-sati", "saturn-dasha"], "grief": ["sade-sati"], "calm": ["moon-8th-transit", "mars-dasha"],
    "equanimity": ["moon-8th-transit"], "anger": ["mars-dasha"], "self_control": ["rahu-dasha"],
    "detachment": ["rahu-dasha"], "knowledge": ["jupiter-dasha"], "dharma": ["jupiter-dasha"],
    "effort": ["tenth-house-strong"], "duty": ["tenth-house-strong"], "skill": ["tenth-house-strong"],
}


def _names(speaker: str, vid: str) -> tuple[tuple[str, str], tuple[str, str] | None]:
    if speaker.startswith("Narrator") or speaker.startswith("Narada, of"):
        who = "Narrator" if speaker.startswith("Narrator") else "Narada"
        return NAMES[who], None
    parts = [p.strip() for p in speaker.split(" to ")]
    sp = NAMES[parts[0]]
    to = parts[1] if len(parts) > 1 else ADDRESSEE_FIX.get(vid)
    return sp, (NAMES[to] if to else None)


def to_app(v, report: dict) -> dict:
    gita = v.book == "bhagavad_gita"
    nums = [int(x) for x in v.ref.split(".")]
    (sp_en, sp_hi), to = _names(v.speaker or "", v.id)
    context = {"en": f"{sp_en} to {to[0]}" if to else sp_en, "hi": f"{to[1]} से {sp_hi}" if to else sp_hi}
    r = report[v.id]
    areas: list[str] = []
    for a in v.areas:
        for x in AREA[a]:
            if x not in areas:
                areas.append(x)
    situations = sorted({s for t in v.themes for s in SITUATION.get(t, [])}) or ["confused"]
    triggers = sorted({t for th in v.themes for t in TRIGGER.get(th, [])}) + ["general"]
    if "relationships" in v.areas:
        triggers.insert(0, "seventh-house-afflicted")
    editions = [s["name"] for s in v.sources if s["role"] in ("primary", "witness")]
    translations = r["translations_compared"] + r.get("hindi_translations_compared", [])
    return {
        "id": v.id,
        "source": "gita" if gita else "ramayana",
        "citation": {
            "work": "Bhagavad Gita" if gita else "Valmiki Ramayana",
            "book": nums[0],
            "chapter": None if gita else nums[1],
            "verse": nums[-1],
            "edition": ("Bhandarkar (BORI) critical edition" if gita else
                        "Baroda critical edition" + (f"; vulgate {v.ref_vulgate}" if v.ref_vulgate and v.ref_vulgate != v.ref else "")),
            "speaker": sp_en,
            "addressee": to[0] if to else None,
            "context": context,
        },
        "sanskrit": v.devanagari.replace(" । ", "।\n"),
        "meaning": {"en": v.meaning_en, "hi": v.meaning_hi},
        "translation": {"kind": "own", "name": "Patri team"},
        "sources": {"editions": editions, "translations": translations},
        "tags": {"lifeAreas": areas, "situations": situations, "triggers": triggers},
        "check": {"status": "passed" if v.checked else "pending", "checkedAt": CHECKED_AT if v.checked else None, "issues": []},
        "clipUrl": None,
        "audioUrl": None,
    }


def build() -> str:
    report = json.loads(REPORT.read_text(encoding="utf-8"))
    rows = [to_app(v, report) for v in load_verses() if v.checked]
    return json.dumps(rows, ensure_ascii=False, indent=1) + "\n"


if __name__ == "__main__":
    OUT.write_text(build(), encoding="utf-8")
    print("wrote", OUT)
