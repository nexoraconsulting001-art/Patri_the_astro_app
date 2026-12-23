"""Rules library: each rule turns chart facts into a traditional meaning.

A rule matches when every fact ID in `when` is present (and, if given, at
least one in `any`). Rules live in data/rules.json so they can be reviewed
and edited without touching code.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

RULES_PATH = Path(__file__).resolve().parent / "data" / "rules.json"

LIFE_AREAS = {
    "self", "career", "money", "family", "marriage", "children", "education",
    "home", "wellbeing", "spirituality", "friends", "travel", "relationships",
}
POLARITIES = {"supportive", "mixed", "needs_care"}
KINDS = {"natal", "transit", "dasha", "yoga", "dosha"}

# Words a rule meaning must never contain: no fear, no fatalism, no medical,
# legal or financial claims, no guarantees.
BANNED = re.compile(
    r"\b(death|die|dies|dying|died|fatal|accident|accidents|disease|diseases|illness|cancer|"
    r"surgery|divorce|widow|widower|guarantee[ds]?|certainly|definitely|will surely|curse[ds]?|"
    r"doomed|ruin|bankrupt|cure[ds]?|gemstone|gemstones|lottery|stock tip)\b",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class Rule:
    id: str
    kind: str
    when: tuple[str, ...]
    any: tuple[str, ...]
    areas: tuple[str, ...]
    polarity: str
    meaning_en: str
    guidance_en: str
    source: str
    status: str  # draft | reviewed


class RuleError(ValueError):
    pass


def validate(raw: list[dict]) -> list[Rule]:
    seen: set[str] = set()
    rules = []
    for r in raw:
        rid = r.get("id")
        if not rid or rid in seen:
            raise RuleError(f"missing or duplicate id: {rid}")
        seen.add(rid)
        if r.get("kind") not in KINDS:
            raise RuleError(f"{rid}: bad kind")
        if not r.get("when"):
            raise RuleError(f"{rid}: empty when")
        if not set(r.get("areas", [])) or not set(r["areas"]) <= LIFE_AREAS:
            raise RuleError(f"{rid}: bad areas {r.get('areas')}")
        if r.get("polarity") not in POLARITIES:
            raise RuleError(f"{rid}: bad polarity")
        if not r.get("source"):
            raise RuleError(f"{rid}: no source")
        for field in ("meaning_en", "guidance_en"):
            text = r.get(field, "")
            if not text:
                raise RuleError(f"{rid}: empty {field}")
            m = BANNED.search(text)
            if m:
                raise RuleError(f"{rid}: banned word '{m.group(0)}' in {field}")
        rules.append(
            Rule(
                id=rid,
                kind=r["kind"],
                when=tuple(r["when"]),
                any=tuple(r.get("any", [])),
                areas=tuple(r["areas"]),
                polarity=r["polarity"],
                meaning_en=r["meaning_en"],
                guidance_en=r["guidance_en"],
                source=r["source"],
                status=r.get("status", "draft"),
            )
        )
    return rules


@lru_cache(maxsize=1)
def load_rules() -> tuple[Rule, ...]:
    return tuple(validate(json.loads(RULES_PATH.read_text(encoding="utf-8"))))


def match(fact_ids, rules=None) -> list[Rule]:
    present = set(fact_ids)
    out = []
    for r in rules if rules is not None else load_rules():
        if all(f in present for f in r.when) and (not r.any or any(f in present for f in r.any)):
            out.append(r)
    return out
