"""HTTP API for the app.

Responses use the app's own shapes (src/domain/types.ts) so screens can show
them directly: Chart, Panchang, Rashifal, Milan, and today's guidance (verse
ids from the shared library, src/data/verses.generated.json).

The mapping functions are plain Python and tested without a server. `create_app`
builds the FastAPI app (extra "server"); run it with
`uvicorn patri_engine.api:app --host 0.0.0.0 --port 8000`.

Today's reading is computed for the birth place's time zone and coordinates:
the app does not ask for the user's current location yet.
"""

from __future__ import annotations

from datetime import date, datetime, time, timezone

try:  # FastAPI looks this name up in the module when it reads the endpoint's annotations
    from starlette.requests import Request
except ImportError:  # pragma: no cover  (the server extra is optional)
    Request = None

from .settings import ENGINE_VERSION
from .chart import BirthInput
from .kundli import Kundli, compute_kundli
from .milan import ashtakoota
from .nakshatra import NAKSHATRAS
from .panchang import compute_panchang
from .rashifal import aaj_ka_rashifal
from .samvad import CARE, NAKSHATRA_HI, QuestionLimit, answer

GRAHA_ORDER = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu"]

# Classical karakatva (what each planet signifies), for the dasha line on the Kundli screen.
DASHA_THEME = {
    "sun": "authority, father and recognition", "moon": "mind, mother and home",
    "mars": "courage, energy and property", "mercury": "learning, trade and communication",
    "jupiter": "wisdom, teachers and children", "venus": "relationships, comfort and the arts",
    "saturn": "discipline, work and patience", "rahu": "ambition, change and the unfamiliar",
    "ketu": "detachment, inner life and spirituality",
}
KOOTA_NAMES = {"varna": "Varna", "vashya": "Vashya", "tara": "Tara", "yoni": "Yoni", "graha_maitri": "Graha Maitri",
               "gana": "Gana", "bhakoot": "Bhakoot", "nadi": "Nadi"}
VARA_LABEL = {"ravivara": "Ravivar", "somavara": "Somvar", "mangalavara": "Mangalvar", "budhavara": "Budhvar",
              "guruvara": "Guruvar", "shukravara": "Shukravar", "shanivara": "Shanivar"}
MOOD = {"supportive": {"en": "Hopeful", "hi": "आशावान"}, "mixed": {"en": "Steady", "hi": "स्थिर"},
        "needs_care": {"en": "Careful", "hi": "सावधान"}}
TARA_HI = {"janma": "जन्म", "sampat": "संपत्", "vipat": "विपत्", "kshema": "क्षेम", "pratyak": "प्रत्यक्",
           "sadhana": "साधना", "naidhana": "नैधन", "mitra": "मित्र", "parama_mitra": "परम मित्र"}


class InputError(ValueError):
    pass


def _title(name: str) -> str:
    return name.replace("_", " ").title()


def birth_input(profile: dict) -> tuple[BirthInput, bool]:
    """(BirthInput, time_known). An unknown birth time uses local noon and no lagna."""
    b = profile.get("birth") or {}
    try:
        d = date.fromisoformat(b["date"])
        lat, lon, tz = float(b["lat"]), float(b["lon"]), str(b["timeZone"])
    except (KeyError, TypeError, ValueError) as e:
        raise InputError("birth needs date, lat, lon and timeZone") from e
    known = bool(b.get("time")) and not b.get("timeUnknown")
    t = time.fromisoformat(b["time"]) if known else time(12, 0)
    return BirthInput(d, t, tz, lat, lon), known


def chart_json(profile: dict, k: Kundli, time_known: bool, today: date | None = None) -> dict:
    lagna = k.chart.lagna.sign if (time_known and k.chart.lagna) else None
    grahas = []
    for name in GRAHA_ORDER:
        g = k.graha(name)
        grahas.append({
            "graha": name.title(), "sign": g.sign, "degree": round(g.degree, 2),
            "nakshatra": NAKSHATRAS.index(g.nakshatra), "pada": g.nakshatra_pada,
            "retrograde": bool(g.retrograde or name in ("rahu", "ketu")),
            "house": g.house if (lagna is not None and g.house) else g.house_from_moon,
        })
    # The first mahadasha began before birth; show it from the birth date (the balance at birth).
    born = profile["birth"]["date"]
    maha = [{"lord": p.lord.title(), "start": max(p.start.date().isoformat(), born), "end": p.end.date().isoformat()}
            for p in k.dashas if p.end.date().isoformat() > born]
    when = datetime.combine(today or datetime.now(timezone.utc).date(), time(12, 0), timezone.utc)
    md, ad, _ = k.current_dasha(when)
    moon = k.graha("moon")
    return {
        "profileId": profile.get("id", ""),
        "lagna": lagna,
        "rashi": moon.sign,
        "nakshatra": NAKSHATRAS.index(moon.nakshatra),
        "grahas": grahas,
        "mahadasha": maha,
        "current": {"maha": md.lord.title(), "antar": ad.lord.title(), "from": md.start.date().isoformat(),
                    "to": md.end.date().isoformat(), "theme": DASHA_THEME[md.lord]},
        "isSample": False,
        "timeKnown": time_known,
    }


def _hhmm(iso: str) -> str:
    return iso[11:16]


def panchang_json(p, place_label: str) -> dict:
    return {
        "day": p.date, "place": place_label, "tithi": _title(p.tithi.name), "nakshatra": _title(p.nakshatra.name),
        "vara": VARA_LABEL[p.vara],
        "rahuKaal": f"{_hhmm(p.rahu_kaal[0])}–{_hhmm(p.rahu_kaal[1])}" if p.rahu_kaal else "",
        "abhijit": f"{_hhmm(p.abhijit[0])}–{_hhmm(p.abhijit[1])}" if p.abhijit else "",
        "isSample": False,
    }


def today_json(profile: dict, day: date, recent_verse_ids: list[str] | None = None) -> dict:
    bi, known = birth_input(profile)
    k = compute_kundli(bi)
    r = aaj_ka_rashifal(k, day, bi.tz, bi.latitude, bi.longitude, user_key=profile.get("id", ""),
                        recent_verse_ids=frozenset(recent_verse_ids or []))
    moon_h = r.highlights[0]
    house = int(moon_h.rule_id.rsplit("moon", 1)[1])
    good = moon_h.polarity == "supportive"
    nak = r.panchang["nakshatra"]["index"]
    tara_n, tara = r.tara["number"], r.tara["name"]
    why = {
        "en": (f"Today the Moon moves through house {house} from your Moon sign, traditionally "
               f"{'a favourable' if good else 'a testing'} position, and today's nakshatra {_title(NAKSHATRAS[nak])} "
               f"is tara {tara_n} ({_title(tara)}) from your birth nakshatra."),
        "hi": (f"आज चंद्रमा आपकी चंद्र राशि से {house}वें भाव में है, जिसे परंपरा में "
               f"{'शुभ' if good else 'सावधानी का'} स्थान माना जाता है, और आज का नक्षत्र {NAKSHATRA_HI[nak]} "
               f"आपके जन्म नक्षत्र से {tara_n}वाँ तारा ({TARA_HI[tara]}) है।"),
    }
    panchang = compute_panchang(day, bi.tz, bi.latitude, bi.longitude)
    return {
        "chart": chart_json(profile, k, known, day),
        "rashifal": {"rashi": r.moon_sign, "day": r.date, "text": r.aaj_ka_marg, "mood": MOOD[r.tone],
                     "why": why, "tone": r.tone, "focusAreas": r.focus_areas, "isSample": False},
        "panchang": panchang_json(panchang, profile.get("birth", {}).get("place", "")),
        "guidance": {"day": r.date, "ramId": r.ram_verse.id if r.ram_verse else None,
                     "krishnaId": r.krishna_verse.id if r.krishna_verse else None,
                     "aajKaMarg": r.aaj_ka_marg, "sankalp": r.sankalp, "why": why, "isSample": False},
        "highlights": [{"ruleId": h.rule_id, "areas": h.areas, "polarity": h.polarity, "text": h.meaning_en,
                        "guidance": h.guidance_en, "factIds": h.fact_ids} for h in r.highlights],
    }


def milan_json(a: dict, b: dict) -> dict:
    ka = compute_kundli(birth_input(a)[0])
    kb = compute_kundli(birth_input(b)[0])
    # Ashtakoota is asymmetric (groom and bride); without that, the first person counts as groom.
    groom, bride = (kb, ka) if (a.get("gender") == "female" and b.get("gender") == "male") else (ka, kb)
    m = ashtakoota(groom.graha("moon").longitude, bride.graha("moon").longitude)
    note = m.note
    if m.nadi_dosha:
        note = "Nadi dosha is present. " + note
    if m.bhakoot_dosha:
        note = "Bhakoot dosha is present. " + note
    return {
        "aProfileId": a.get("id", ""), "bProfileId": b.get("id", ""), "total": m.total, "max": 36,
        "parts": [{"name": KOOTA_NAMES[x.name], "score": x.score, "max": x.max_score} for x in m.kootas],
        "note": note, "isSample": False,
    }


def client_address(forwarded: str | None, peer: str | None) -> str:
    """The caller's address. Only Caddy reaches nginx, and it writes the last X-Forwarded-For entry."""
    last = (forwarded or "").split(",")[-1].strip()
    return last or peer or "unknown"


def samvad_json(profile: dict, question: str, lang: str, history: list, recent: list, address: str, client=None) -> dict:
    bi, known = birth_input(profile)
    return answer(question, bi, known, lang=lang, relation=str(profile.get("relation", "self")), history=history,
                  recent_verse_ids=recent, address=address, client=client)


def samvad_for_user(user_id, profile_id: str, request_id: str, question: str, lang: str, history: list, recent: list,
                    address: str, client=None) -> dict:
    """Samvad for a signed-in user: their saved birth details, and one credit unless the reply is free.

    Raises LookupError when the profile is not theirs, and NoQuestionsLeft or AlreadyAsked.
    """
    from .accounts import charge_question, get_profile

    profile = get_profile(user_id, profile_id)
    if profile is None:
        raise LookupError("no such profile")
    with charge_question(user_id, request_id) as charge:
        reply = samvad_json(profile, question, lang, history, recent, address, client)
        if reply["kind"] != "care":  # what someone writes in a crisis is never stored
            charge.save(profile["id"], question.strip(), reply, free=not reply["charge"])
    return reply


def create_app():
    from contextlib import asynccontextmanager

    from fastapi import Body, FastAPI, HTTPException

    from .accounts import AlreadyAsked, NoQuestionsLeft, accounts_enabled, db, require_user, saved_answer
    from .accounts.routes import router as accounts_router

    @asynccontextmanager
    async def lifespan(_app):
        if accounts_enabled():
            db.migrate()
        yield
        db.close_pool()

    api = FastAPI(title="Patri engine", version=ENGINE_VERSION, lifespan=lifespan)
    if accounts_enabled():
        api.include_router(accounts_router)

    def guard(fn, *args):
        try:
            return fn(*args)
        except InputError as e:
            raise HTTPException(status_code=422, detail=str(e)) from e
        except ValueError as e:  # e.g. a date outside the ephemeris range
            raise HTTPException(status_code=422, detail=str(e)) from e

    @api.get("/api/health")
    def health():
        return {"ok": True, "engine": ENGINE_VERSION, "accounts": accounts_enabled()}

    @api.post("/api/chart")
    def chart(profile: dict = Body(..., embed=True)):
        def run():
            bi, known = birth_input(profile)
            return chart_json(profile, compute_kundli(bi), known)
        return guard(run)

    @api.post("/api/today")
    def today(profile: dict = Body(...), day: str = Body(...), recentVerseIds: list[str] = Body(default=[])):
        try:
            d = date.fromisoformat(day)
        except ValueError as e:
            raise HTTPException(status_code=422, detail="day must be YYYY-MM-DD") from e
        return guard(today_json, profile, d, recentVerseIds)

    @api.post("/api/milan")
    def milan(a: dict = Body(...), b: dict = Body(...)):
        return guard(milan_json, a, b)

    # A plain (not async) function: FastAPI runs it in a thread, so a slow answer does not hold up other requests.
    @api.post("/api/samvad")
    def samvad(request: Request, profile: dict = Body(...), question: str = Body(...), lang: str = Body(default="en"),
               history: list[dict] = Body(default=[]), recentVerseIds: list[str] = Body(default=[]),
               requestId: str = Body(default="", pattern=r"^[A-Za-z0-9_-]{0,64}$")):
        # A message about self-harm is answered before sign-in, credits and limits, and is not stored.
        user = require_user(request) if accounts_enabled() and not CARE.search(question) else None
        if user and not requestId:
            raise HTTPException(status_code=422, detail="requestId is missing")
        address = client_address(request.headers.get("x-forwarded-for"), request.client.host if request.client else None)
        try:
            if user:
                return guard(samvad_for_user, user, str(profile.get("id", "")), requestId, question, lang, history, recentVerseIds, address)
            return guard(samvad_json, profile, question, lang, history, recentVerseIds, address)
        except LookupError as e:
            raise HTTPException(status_code=404, detail="no such profile") from e
        except NoQuestionsLeft as e:
            raise HTTPException(status_code=402, detail="no questions left") from e
        except AlreadyAsked as e:  # a retry after a lost reply gets the answer already paid for
            if (saved := saved_answer(user, requestId)) is not None:
                return saved
            raise HTTPException(status_code=409, detail="this question was already sent") from e
        except QuestionLimit as e:
            raise HTTPException(status_code=429, detail="too many questions for now") from e

    @api.post("/api/calc/{slug}")
    def calc(slug: str, profile: dict = Body(...), partner: dict | None = Body(default=None)):
        from .calculators import calc_json
        return guard(calc_json, slug, profile, partner)

    return api


try:  # the server extra is optional; the mapping functions work without it
    app = create_app()
except ImportError:  # pragma: no cover
    app = None
