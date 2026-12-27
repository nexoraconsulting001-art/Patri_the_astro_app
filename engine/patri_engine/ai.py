"""AI layer: Claude writes the reading, but only from our facts and rules.

Flow: facts + matched rules -> one Claude request with a fixed system prompt
and a JSON schema -> checker -> answer. Every sentence must cite fact or rule
IDs it was given; any planet, sign, house, nakshatra, yoga or year it names
must appear in what it cites; banned wording (death, illness, guarantees...)
is refused. If the key is missing, the API fails, the model declines, or the
checker rejects anything, we return a template answer built from the rules.

Settings (server environment):
  ANTHROPIC_API_KEY  the key, read by the SDK; never stored in the repo
  PATRI_LLM_MODEL    model ID, default below
  PATRI_LLM_EFFORT   low | medium | high, default medium
"""

from __future__ import annotations

import json
import logging
import os
import re
from dataclasses import dataclass, field

from .facts import Fact
from .nakshatra import NAKSHATRAS
from .rules import BANNED, Rule
from .zodiac import SIGNS

log = logging.getLogger("patri.ai")

DEFAULT_MODEL = "claude-opus-5-6"
DEFAULT_EFFORT = "medium"
MAX_SENTENCES = 8
MAX_WORDS = 60

SYSTEM_PROMPT = """You write short, kind Vedic astrology readings for the Patri app.

You are given the user's question, a list of FACTS computed from their birth chart \
(each with an id), and a list of RULES (traditional meanings, each with an id). \
Answer only from these. Do not add any placement, timing, yoga or claim that is not \
in a fact or rule you cite. If they do not answer the question, say gently that the \
chart details available do not speak to it.

Every sentence must list in "cites" the ids of the facts or rules it relies on. \
Never name a planet, sign, house, nakshatra, yoga or year that is not in what that \
sentence cites.

Tone: warm, practical, respectful of tradition, in plain English. Speak of \
tendencies and guidance, never certainties. Never mention death, illness, disease, \
accidents, surgery, divorce, curses, ruin, gemstones, cures, lotteries or stock tips, \
and never promise or guarantee outcomes. Do not give medical, legal or financial advice.

Write 3 to 6 sentences, each under 40 words."""

SCHEMA = {
    "type": "object",
    "properties": {
        "sentences": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "text": {"type": "string"},
                    "cites": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["text", "cites"],
                "additionalProperties": False,
            },
        }
    },
    "required": ["sentences"],
    "additionalProperties": False,
}

PLANETS = {
    "sun": "sun", "surya": "sun", "moon": "moon", "chandra": "moon", "mars": "mars",
    "mangal": "mars", "mercury": "mercury", "budh": "mercury", "budha": "mercury",
    "jupiter": "jupiter", "guru": "jupiter", "brihaspati": "jupiter", "venus": "venus",
    "shukra": "venus", "saturn": "saturn", "shani": "saturn", "rahu": "rahu", "ketu": "ketu",
}
SIGN_WORDS = {w.lower(): s for s, e in SIGNS for w in (s, e)}
_WORD = re.compile(r"[a-z]+")
_HOUSE = re.compile(r"\b(\d{1,2})(?:st|nd|rd|th)\s+house\b|\bhouse\s+(\d{1,2})\b")
_YEAR = re.compile(r"\b(1[89]\d\d|2[01]\d\d)\b")


@dataclass(frozen=True)
class Sentence:
    text: str
    cites: tuple[str, ...]


@dataclass
class Answer:
    sentences: list[Sentence]
    source: str  # "ai" or "template"
    model: str | None = None
    reason: str | None = None  # why the template was used
    problems: list[str] = field(default_factory=list)

    @property
    def text(self) -> str:
        return " ".join(s.text for s in self.sentences)


def _sources(facts: dict[str, Fact], rules: list[Rule]) -> dict[str, str]:
    src = {fid: f"{fid} {f.text}" for fid, f in facts.items()}
    for r in rules:
        src[r.id] = f"{r.id} {' '.join(r.when)} {r.meaning_en} {r.guidance_en}"
    return {k: v.lower() for k, v in src.items()}


def check(sentences: list[Sentence], facts: dict[str, Fact], rules: list[Rule]) -> list[str]:
    """Returns a list of problems; empty means every sentence is grounded and safe."""
    src = _sources(facts, rules)
    problems: list[str] = []
    if not sentences:
        return ["no sentences"]
    if len(sentences) > MAX_SENTENCES:
        problems.append(f"too many sentences ({len(sentences)})")
    for i, s in enumerate(sentences, 1):
        low = s.text.lower()
        if BANNED.search(s.text):
            problems.append(f"s{i}: banned wording")
        if len(s.text.split()) > MAX_WORDS:
            problems.append(f"s{i}: too long")
        if not s.cites:
            problems.append(f"s{i}: cites nothing")
            continue
        unknown = [c for c in s.cites if c not in src]
        if unknown:
            problems.append(f"s{i}: unknown ids {unknown}")
            continue
        cited = " ".join(src[c] for c in s.cites)
        cited_words = set(_WORD.findall(cited))
        for w in set(_WORD.findall(low)):
            if w in PLANETS and PLANETS[w] not in cited_words and w not in cited_words:
                problems.append(f"s{i}: names {w} without citing it")
            if w in SIGN_WORDS and SIGN_WORDS[w] not in cited_words and w not in cited_words:
                problems.append(f"s{i}: names sign {w} without citing it")
        for name in NAKSHATRAS:
            spoken = name.replace("_", " ")
            if re.search(rf"\b{spoken}\b", low) and name not in cited and spoken not in cited:
                problems.append(f"s{i}: names nakshatra {spoken} without citing it")
        for m in _HOUSE.finditer(low):
            h = m.group(1) or m.group(2)
            if not re.search(rf"(?:house|=)\s*{h}\b|\b{h}(?:st|nd|rd|th)\b", cited):
                problems.append(f"s{i}: names house {h} without citing it")
        for y in _YEAR.findall(low):
            if y not in cited:
                problems.append(f"s{i}: names year {y} without citing it")
        if "yoga" in low:
            named = re.findall(r"([a-z-]+)\s+yoga", low)
            for n in named:
                if n not in {"a", "this", "the", "that", "raja", "viparita", "your"} and n not in cited:
                    problems.append(f"s{i}: names {n} yoga without citing it")
    return problems


def _priority(r: Rule) -> tuple:
    order = {"dasha": 0, "transit": 1, "yoga": 2, "dosha": 3, "natal": 4}
    slow = any(p in r.id for p in ("saturn", "jupiter", "rahu", "ketu"))
    return (order[r.kind], 0 if slow else 1, r.id)


def template_answer(rules: list[Rule], reason: str, limit: int = 3) -> Answer:
    picked = sorted(rules, key=_priority)[:limit]
    sentences = []
    for r in picked:
        sentences.append(Sentence(r.meaning_en, (r.id,)))
    if picked:
        sentences.append(Sentence(picked[0].guidance_en, (picked[0].id,)))
    else:
        sentences.append(Sentence("The chart details available do not speak clearly to this question.", ()))
    return Answer(sentences, "template", reason=reason)


def build_request(question: str, facts: dict[str, Fact], rules: list[Rule]) -> dict:
    payload = {
        "question": question,
        "facts": [{"id": f.id, "text": f.text} for f in facts.values()],
        "rules": [{"id": r.id, "meaning": r.meaning_en, "guidance": r.guidance_en,
                   "areas": list(r.areas), "tone": r.polarity} for r in rules],
    }
    return {
        "model": os.environ.get("PATRI_LLM_MODEL", DEFAULT_MODEL),
        "max_tokens": 16000,
        "betas": ["server-side-fallback-2026-07-01"],
        "fallbacks": "default",
        "system": [{"type": "text", "text": SYSTEM_PROMPT, "cache_control": {"type": "ephemeral"}}],
        "messages": [{"role": "user", "content": json.dumps(payload, ensure_ascii=False)}],
        "output_config": {"effort": os.environ.get("PATRI_LLM_EFFORT", DEFAULT_EFFORT),
                          "format": {"type": "json_schema", "schema": SCHEMA}},
    }


def _client():
    import anthropic

    return anthropic.Anthropic()


def call_model(req: dict, client=None) -> tuple[dict | None, str | None, str | None]:
    """One request. Returns (parsed JSON, model that answered, None) or (None, None, reason)."""
    if client is None:
        if not os.environ.get("ANTHROPIC_API_KEY"):
            return None, None, "no_api_key"
        client = _client()
    import anthropic

    try:
        resp = client.beta.messages.create(**req)
    except anthropic.RateLimitError:
        return None, None, "rate_limited"
    except anthropic.APIStatusError as e:
        return None, None, f"api_error_{e.status_code}"
    except anthropic.APIConnectionError:
        return None, None, "connection_error"
    usage = getattr(resp, "usage", None)
    if usage is not None:
        log.info("claude model=%s stop=%s input=%s cache_read=%s output=%s", getattr(resp, "model", None), resp.stop_reason,
                 usage.input_tokens, usage.cache_read_input_tokens, usage.output_tokens)
    if resp.stop_reason != "end_turn":
        return None, None, f"stop_{resp.stop_reason}"
    texts = [b.text for b in resp.content if getattr(b, "type", None) == "text"]
    try:
        data = json.loads(texts[-1])
    except (IndexError, ValueError):
        return None, None, "bad_json"
    if not isinstance(data, dict):
        return None, None, "bad_json"
    return data, getattr(resp, "model", req["model"]), None


def ask(question: str, facts: dict[str, Fact], rules: list[Rule], client=None) -> Answer:
    """Claude's grounded answer, or the template answer with the reason it was used."""
    data, model, reason = call_model(build_request(question, facts, rules), client)
    if data is None:
        return template_answer(rules, reason)
    try:
        sentences = [Sentence(str(s["text"]).strip(), tuple(s["cites"])) for s in data["sentences"]]
    except (KeyError, TypeError):
        return template_answer(rules, "bad_json")
    problems = check(sentences, facts, rules)
    if problems:
        ans = template_answer(rules, "checker")
        ans.problems = problems
        return ans
    return Answer(sentences, "ai", model=model)
