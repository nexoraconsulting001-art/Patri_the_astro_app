"""The free calculators (app menu and, later, public web pages).

Each calculator answers in one shape the app shows as it is:
``{"slug", "lines": [{"label": {en, hi}, "value": {en, hi}}], "notes": [{en, hi}], "isSample": False}``.
Lines are plain facts from the engine (no predictions); notes say where
traditions differ or what the result rests on.
"""

from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone

from .api import DASHA_THEME, NAKSHATRA_HI, InputError, birth_input, milan_json
from .kundli import Kundli, compute_kundli
from .nakshatra import NAKSHATRAS
from .transits import saturn_windows
from .yogas import manglik

RASHI = [("Mesha", "मेष"), ("Vrishabh", "वृषभ"), ("Mithun", "मिथुन"), ("Kark", "कर्क"), ("Simha", "सिंह"),
         ("Kanya", "कन्या"), ("Tula", "तुला"), ("Vrishchik", "वृश्चिक"), ("Dhanu", "धनु"), ("Makar", "मकर"),
         ("Kumbh", "कुंभ"), ("Meen", "मीन")]
WEST = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn",
        "Aquarius", "Pisces"]
GRAHA = {"sun": ("Sun", "सूर्य"), "moon": ("Moon", "चंद्र"), "mars": ("Mars", "मंगल"), "mercury": ("Mercury", "बुध"),
         "jupiter": ("Jupiter", "गुरु"), "venus": ("Venus", "शुक्र"), "saturn": ("Saturn", "शनि"),
         "rahu": ("Rahu", "राहु"), "ketu": ("Ketu", "केतु")}
PHASE = {
    "sade_sati_rising": ("Sade Sati, first phase (Saturn in the 12th from the Moon)", "साढ़े साती, पहला चरण (चंद्र से 12वें भाव में शनि)"),
    "sade_sati_peak": ("Sade Sati, peak phase (Saturn over the Moon sign)", "साढ़े साती, मध्य चरण (चंद्र राशि पर शनि)"),
    "sade_sati_setting": ("Sade Sati, last phase (Saturn in the 2nd from the Moon)", "साढ़े साती, अंतिम चरण (चंद्र से दूसरे भाव में शनि)"),
    "kantaka_dhaiya": ("Kantaka dhaiya (Saturn in the 4th from the Moon)", "कंटक ढैया (चंद्र से चौथे भाव में शनि)"),
    "ashtama_dhaiya": ("Ashtama dhaiya (Saturn in the 8th from the Moon)", "अष्टम ढैया (चंद्र से आठवें भाव में शनि)"),
}
# The planet ruling each number in Indian numerology (Cheiro's table, used by most Indian numerologists).
NUMBER_LORD = {1: "sun", 2: "moon", 3: "jupiter", 4: "rahu", 5: "mercury", 6: "venus", 7: "ketu", 8: "saturn", 9: "mars"}

SLUGS = ("free-kundli", "kundli-milan", "mangal-dosha", "sade-sati", "dasha", "nakshatra", "lagna", "moon-sign",
         "numerology")

NO_TIME = {"en": "Birth time not given: the lagna and houses from it need the exact time, so they are left out.",
           "hi": "जन्म समय नहीं दिया गया: लग्न और उससे भाव के लिए सही समय चाहिए, इसलिए वे नहीं दिखाए गए।"}


def _t(en: str, hi: str | None = None) -> dict:
    return {"en": en, "hi": hi if hi is not None else en}


def _line(label_en: str, label_hi: str, value: dict) -> dict:
    return {"label": _t(label_en, label_hi), "value": value}


def _sign(i: int) -> dict:
    return _t(f"{RASHI[i][0]} ({WEST[i]})", RASHI[i][1])


def _nak(i: int, pada: int | None = None) -> dict:
    name = NAKSHATRAS[i].replace("_", " ").title()
    if pada:
        return _t(f"{name}, pada {pada}", f"{NAKSHATRA_HI[i]}, पद {pada}")
    return _t(name, NAKSHATRA_HI[i])


def _graha(name: str) -> dict:
    return _t(*GRAHA[name])


def _d(dt: datetime | None) -> str:
    return dt.date().isoformat() if dt else ""


def _moon_lines(k: Kundli) -> list[dict]:
    m = k.graha("moon")
    return [
        _line("Moon sign (Rashi)", "चंद्र राशि", _sign(m.sign)),
        _line("Rashi lord", "राशि स्वामी", _graha(m.sign_lord)),
        _line("Birth nakshatra", "जन्म नक्षत्र", _nak(NAKSHATRAS.index(m.nakshatra), m.nakshatra_pada)),
        _line("Nakshatra lord", "नक्षत्र स्वामी", _graha(m.nakshatra_lord)),
    ]


def _lagna_lines(k: Kundli, known: bool) -> list[dict]:
    if not known or not k.chart.lagna:
        return []
    lg = k.chart.lagna
    return [
        _line("Lagna (Ascendant)", "लग्न", _sign(lg.sign)),
        _line("Lagna degree", "लग्न अंश", _t(f"{lg.degree:.2f}°")),
        _line("Lagna nakshatra", "लग्न नक्षत्र", _nak(NAKSHATRAS.index(k.lagna_nakshatra))),
    ]


def _dasha_lines(k: Kundli, born: date, when: datetime) -> list[dict]:
    md, ad, _ = k.current_dasha(when)
    lines = [
        _line("Current mahadasha", "वर्तमान महादशा",
              _t(f"{GRAHA[md.lord][0]} ({_d(md.start)} to {_d(md.end)})", f"{GRAHA[md.lord][1]} ({_d(md.start)} से {_d(md.end)})")),
        _line("Current antardasha", "वर्तमान अंतर्दशा",
              _t(f"{GRAHA[ad.lord][0]} ({_d(ad.start)} to {_d(ad.end)})", f"{GRAHA[ad.lord][1]} ({_d(ad.start)} से {_d(ad.end)})")),
        _line("Mahadasha lord signifies", "महादशा स्वामी के कारकत्व", _t(DASHA_THEME[md.lord])),
    ]
    for p in k.dashas:
        if p.end.date() <= born:
            continue
        start = max(p.start.date(), born).isoformat()
        lines.append(_line(f"{GRAHA[p.lord][0]} mahadasha", f"{GRAHA[p.lord][1]} महादशा",
                           _t(f"{start} to {_d(p.end)}", f"{start} से {_d(p.end)}")))
    return lines


def _reduce(n: int) -> int:
    while n > 9:
        n = sum(int(c) for c in str(n))
    return n


def numerology_json(birth_date: date) -> dict:
    mulank = _reduce(birth_date.day)
    bhagyank = _reduce(sum(int(c) for c in birth_date.strftime("%d%m%Y")))
    return {
        "slug": "numerology",
        "lines": [
            _line("Mulank (birth number)", "मूलांक", _t(str(mulank))),
            _line("Mulank planet", "मूलांक ग्रह", _graha(NUMBER_LORD[mulank])),
            _line("Bhagyank (destiny number)", "भाग्यांक", _t(str(bhagyank))),
            _line("Bhagyank planet", "भाग्यांक ग्रह", _graha(NUMBER_LORD[bhagyank])),
        ],
        "notes": [
            _t("Mulank is the day of birth reduced to one digit; bhagyank is the whole birth date reduced to one digit. "
               "Numerology is a separate tradition, not part of classical Jyotish.",
               "मूलांक जन्म तिथि (दिन) के अंकों का एक अंक तक योग है; भाग्यांक पूरी जन्म तारीख के अंकों का एक अंक तक योग है। "
               "अंक ज्योतिष एक अलग परंपरा है, शास्त्रीय ज्योतिष का भाग नहीं।"),
        ],
        "isSample": False,
    }


def calc_json(slug: str, profile: dict, partner: dict | None = None, today: date | None = None) -> dict:
    if slug not in SLUGS:
        raise InputError(f"unknown calculator {slug!r}")
    if slug == "numerology":
        try:
            return numerology_json(date.fromisoformat(profile["birth"]["date"]))
        except (KeyError, TypeError, ValueError) as e:
            raise InputError("birth needs a date") from e
    if slug == "kundli-milan":
        if not partner:
            raise InputError("kundli-milan needs a partner")
        m = milan_json(profile, partner)
        hi_names = {"Varna": "वर्ण", "Vashya": "वश्य", "Tara": "तारा", "Yoni": "योनि", "Graha Maitri": "ग्रह मैत्री",
                    "Gana": "गण", "Bhakoot": "भकूट", "Nadi": "नाड़ी"}
        lines = [_line("Total gunas", "कुल गुण", _t(f"{m['total']:g} / 36"))]
        lines += [_line(p["name"], hi_names[p["name"]], _t(f"{p['score']:g} / {p['max']:g}")) for p in m["parts"]]
        return {"slug": slug, "lines": lines, "notes": [_t(m["note"])], "milan": m, "isSample": False}

    bi, known = birth_input(profile)
    k = compute_kundli(bi)
    day = today or datetime.now(timezone.utc).date()
    when = datetime.combine(day, time(12, 0), timezone.utc)
    born = date.fromisoformat(profile["birth"]["date"])
    notes: list[dict] = []
    lines: list[dict] = []

    if slug == "moon-sign":
        lines = _moon_lines(k)[:2]
    elif slug == "nakshatra":
        lines = _moon_lines(k)[2:]
    elif slug == "lagna":
        lines = _lagna_lines(k, known)
        if not lines:
            raise InputError("the lagna needs the birth time")
    elif slug == "dasha":
        lines = _dasha_lines(k, born, when)
        notes.append(_t("Vimshottari dasha from the Moon's nakshatra at birth (year of 365.25 days).",
                        "जन्म के समय चंद्र नक्षत्र से विंशोत्तरी दशा (365.25 दिन का वर्ष)।"))
    elif slug == "mangal-dosha":
        d = manglik(k)
        det = d.detail
        yes, no = _t("Yes", "हाँ"), _t("No", "नहीं")
        lines.append(_line("Mangal dosha", "मंगल दोष", yes if d.present else no))
        if det["from_lagna"] is not None:
            lines.append(_line("Mars from the lagna", "लग्न से मंगल",
                               _t(f"house {det['mars_house']}", f"{det['mars_house']}वाँ भाव")))
        lines.append(_line("Mars from the Moon", "चंद्र से मंगल",
                           _t(f"house {det['mars_house_from_moon']}", f"{det['mars_house_from_moon']}वाँ भाव")))
        notes.append(_t("Counted when Mars is in the 1st, 2nd, 4th, 7th, 8th or 12th house from the lagna or the Moon. "
                        "Some traditions leave out the 2nd house or also count from Venus, and many cancellations are taught.",
                        "मंगल लग्न या चंद्र से 1, 2, 4, 7, 8 या 12वें भाव में हो तो दोष माना जाता है। कुछ परंपराएँ दूसरा भाव नहीं "
                        "गिनतीं या शुक्र से भी गिनती हैं, और कई परिहार बताए गए हैं।"))
    elif slug == "sade-sati":
        moon_sign = k.graha("moon").sign
        lines.append(_line("Moon sign (Rashi)", "चंद्र राशि", _sign(moon_sign)))
        windows = saturn_windows(moon_sign, when, when + timedelta(days=round(365.25 * 25)))
        current = [w for w in windows if w.start is None]
        if current:
            w = current[0]
            lines.append(_line("Now", "अभी", _t(*PHASE[w.phase])))
            lines.append(_line("Until", "कब तक", _t(_d(w.end)) if w.end else _t("beyond 25 years", "25 वर्ष से आगे")))
        else:
            lines.append(_line("Now", "अभी", _t("No Sade Sati or dhaiya", "न साढ़े साती, न ढैया")))
        for w in windows:
            if w.start is None:
                continue
            lines.append(_line(PHASE[w.phase][0].split(" (")[0], PHASE[w.phase][1].split(" (")[0],
                               _t(f"{_d(w.start)} to {_d(w.end)}", f"{_d(w.start)} से {_d(w.end)}") if w.end else
                               _t(f"from {_d(w.start)}", f"{_d(w.start)} से")))
        notes.append(_t("Covers the next 25 years. Dates are Saturn's sign changes (Lahiri sidereal). A retrograde Saturn can leave a sign and "
                        "return, which shows as separate windows.",
                        "अगले 25 वर्ष। तिथियाँ शनि के राशि परिवर्तन की हैं (लाहिड़ी)। वक्री शनि राशि छोड़कर लौट सकता है, जो अलग अवधियों में दिखता है।"))
    elif slug == "free-kundli":
        lines = _lagna_lines(k, known)[:1] + _moon_lines(k)
        for name in GRAHA:
            g = k.graha(name)
            house = g.house if (known and g.house) else g.house_from_moon
            where = "from lagna" if (known and g.house) else "from Moon"
            where_hi = "लग्न से" if (known and g.house) else "चंद्र से"
            retro = " (R)" if g.retrograde and name not in ("rahu", "ketu") else ""
            lines.append(_line(GRAHA[name][0], GRAHA[name][1], _t(
                f"{RASHI[g.sign][0]} {g.degree:.2f}°{retro}, house {house} {where}",
                f"{RASHI[g.sign][1]} {g.degree:.2f}°{retro}, {where_hi} {house}वाँ भाव")))
        md, ad, _ = k.current_dasha(when)
        lines.append(_line("Current dasha", "वर्तमान दशा", _t(f"{GRAHA[md.lord][0]} – {GRAHA[ad.lord][0]}",
                                                             f"{GRAHA[md.lord][1]} – {GRAHA[ad.lord][1]}")))
    if not known and slug in ("free-kundli", "mangal-dosha"):
        notes.append(NO_TIME)
    return {"slug": slug, "lines": lines, "notes": notes, "isSample": False}
