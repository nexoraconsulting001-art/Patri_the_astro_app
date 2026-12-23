"""Classical yogas and doshas detected from a kundli.

Each result names the rule it used, so the reading can cite it. Only yogas
with a clear, widely agreed definition are included. Where traditions
differ, the rule used is stated in `rule` and, for doshas, `tradition_note`.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass

from .dignity import EXALTATION, OWN_SIGNS, SIGN_LORDS
from .kundli import Kundli, house_from

KENDRA = {1, 4, 7, 10}
TRIKONA = {1, 5, 9}
DUSTHANA = {6, 8, 12}
TARA_GRAHAS = ["mars", "mercury", "jupiter", "venus", "saturn"]  # excludes Sun, Moon, nodes
NATURAL_BENEFICS = ["mercury", "jupiter", "venus"]
MAHAPURUSHA = {"mars": "ruchaka", "mercury": "bhadra", "jupiter": "hamsa", "venus": "malavya", "saturn": "shasha"}


@dataclass
class Yoga:
    key: str
    planets: list[str]
    rule: str
    source: str
    tradition_note: str | None = None

    def to_dict(self):
        return asdict(self)


def _house_lord(lagna_sign: int, house: int) -> str:
    return SIGN_LORDS[(lagna_sign + house - 1) % 12]


def find_yogas(k: Kundli) -> list[Yoga]:
    g = {x.name: x for x in k.grahas}
    lagna = k.chart.lagna.sign if k.chart.lagna else None
    out: list[Yoga] = []

    if g["jupiter"].house_from_moon in KENDRA:
        out.append(Yoga("gajakesari", ["jupiter", "moon"], "Jupiter in a kendra (1, 4, 7, 10) from the Moon", "BPHS"))

    if g["sun"].sign == g["mercury"].sign:
        out.append(Yoga("budhaditya", ["sun", "mercury"], "Sun and Mercury in the same sign", "classical (Phaladeepika)"))

    if g["moon"].sign == g["mars"].sign:
        out.append(Yoga("chandra_mangala", ["moon", "mars"], "Moon and Mars in the same sign", "BPHS"))

    if lagna is not None:
        for p, name in MAHAPURUSHA.items():
            strong = g[p].sign in OWN_SIGNS[p] or g[p].sign == EXALTATION[p][0]
            if strong and g[p].house in KENDRA:
                out.append(Yoga(f"{name}_mahapurusha", [p], f"{p.title()} in own or exaltation sign in a kendra from the lagna", "BPHS"))

    second = [p for p in TARA_GRAHAS if g[p].house_from_moon == 2]
    twelfth = [p for p in TARA_GRAHAS if g[p].house_from_moon == 12]
    if second and twelfth:
        out.append(Yoga("durudhara", second + twelfth, "planets (not Sun or nodes) in both the 2nd and 12th from the Moon", "BPHS"))
    elif second:
        out.append(Yoga("sunapha", second, "a planet (not Sun or nodes) in the 2nd from the Moon", "BPHS"))
    elif twelfth:
        out.append(Yoga("anapha", twelfth, "a planet (not Sun or nodes) in the 12th from the Moon", "BPHS"))
    else:
        in_kendra_from_moon = [p for p in TARA_GRAHAS if g[p].house_from_moon in KENDRA]
        if not in_kendra_from_moon:
            out.append(Yoga(
                "kemadruma", ["moon"],
                "no planet (not Sun or nodes) in the 2nd or 12th from the Moon, and none in a kendra from the Moon",
                "BPHS",
                "Many cancellations are taught; this applies only the kendra-from-Moon cancellation.",
            ))

    sun_sign = g["sun"].sign
    vesi = [p for p in TARA_GRAHAS if house_from(g[p].sign, sun_sign) == 2]
    vasi = [p for p in TARA_GRAHAS if house_from(g[p].sign, sun_sign) == 12]
    if vesi and vasi:
        out.append(Yoga("ubhayachari", vesi + vasi, "planets (not Moon or nodes) in both the 2nd and 12th from the Sun", "BPHS"))
    elif vesi:
        out.append(Yoga("vesi", vesi, "a planet (not Moon or nodes) in the 2nd from the Sun", "BPHS"))
    elif vasi:
        out.append(Yoga("vasi", vasi, "a planet (not Moon or nodes) in the 12th from the Sun", "BPHS"))

    amala = [p for p in NATURAL_BENEFICS if g[p].house_from_moon == 10 or (lagna is not None and g[p].house == 10)]
    if amala:
        out.append(Yoga("amala", amala, "a natural benefic (Mercury, Jupiter, Venus) in the 10th from the lagna or the Moon", "BPHS"))

    grahas7 = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn"]
    for i, a in enumerate(grahas7):
        for b in grahas7[i + 1:]:
            if SIGN_LORDS[g[a].sign] == b and SIGN_LORDS[g[b].sign] == a:
                out.append(Yoga("parivartana", [a, b], "two planets each in the other's sign (mutual exchange)", "BPHS"))

    if lagna is not None:
        lords = {h: _house_lord(lagna, h) for h in range(1, 13)}
        kendra_lords = {lords[h] for h in KENDRA}
        trikona_lords = {lords[h] for h in TRIKONA}
        for p in grahas7:
            owns = [h for h in range(1, 13) if lords[h] == p]
            if any(h in {4, 7, 10} for h in owns) and any(h in {5, 9} for h in owns):
                out.append(Yoga("yogakaraka", [p], "one planet rules both a kendra (4, 7, 10) and a trikona (5, 9) from the lagna", "BPHS"))
        seen = set()
        for a in grahas7:
            for b in grahas7:
                if a >= b or g[a].sign != g[b].sign:
                    continue
                if (a in kendra_lords and b in trikona_lords) or (b in kendra_lords and a in trikona_lords):
                    if (a, b) not in seen:
                        seen.add((a, b))
                        out.append(Yoga("raja_yoga", [a, b], "a kendra lord and a trikona lord in the same sign", "BPHS"))
        for house, name in ((6, "harsha"), (8, "sarala"), (12, "vimala")):
            lord = lords[house]
            if g[lord].house in DUSTHANA:
                out.append(Yoga(f"{name}_viparita_raja", [lord], f"lord of the {house}th in the 6th, 8th or 12th", "BPHS"))
    return out


@dataclass
class Dosha:
    key: str
    present: bool
    detail: dict
    rule: str
    tradition_note: str

    def to_dict(self):
        return asdict(self)


MANGLIK_HOUSES = {1, 2, 4, 7, 8, 12}


def manglik(k: Kundli) -> Dosha:
    mars = k.graha("mars")
    from_lagna = mars.house in MANGLIK_HOUSES if mars.house is not None else None
    from_moon = mars.house_from_moon in MANGLIK_HOUSES
    return Dosha(
        "manglik",
        bool(from_lagna) or from_moon,
        {"from_lagna": from_lagna, "from_moon": from_moon, "mars_house": mars.house, "mars_house_from_moon": mars.house_from_moon},
        "Mars in the 1st, 2nd, 4th, 7th, 8th or 12th from the lagna or the Moon",
        "Some traditions leave out the 2nd house or also count from Venus, and many cancellations are taught.",
    )


def kaal_sarp(k: Kundli) -> Dosha:
    rahu = k.graha("rahu").longitude
    grahas = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn"]
    offsets = [(k.graha(p).longitude - rahu) % 360.0 for p in grahas]
    all_one_side = all(0 < o < 180 for o in offsets) or all(180 < o < 360 for o in offsets)
    return Dosha(
        "kaal_sarp",
        all_one_side,
        {},
        "all seven planets on one side of the Rahu-Ketu axis",
        "Per some traditions only: Kaal Sarp is not defined in the classical texts (BPHS).",
    )
