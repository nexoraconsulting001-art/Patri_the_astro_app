"""Ashtakoota (36 gun) matching from the two Moon positions.

Agreed rules (same in every source checked): varna by Moon sign, tara,
graha maitri from the natural friendships, bhakoot, nadi, the nakshatra ->
yoni and nakshatra -> gana assignments, and the enemy (0) and same (4) yoni
pairs.

Tables that differ between published sources follow Drik Panchang, the
reference chosen for Patri. They were checked on 2026-12-28 by running made-up
couples through Drik's Kundali Match (tests/reference/drik_milan.json):
- gana: all nine cells checked;
- vashya: 16 of 25 cells checked. The full table follows the one published at
  astrotathya.com, which agrees with all 16 (read with the groom as its row);
- yoni: 28 pairs checked. The full table follows the one published at
  vedicmatch.in, which agrees with all 28.
Cells taken from those tables but not seen on Drik stay listed in UNVERIFIED.
(Checked on 2026-12-31.)
"""

from __future__ import annotations

from dataclasses import asdict, dataclass

from .dignity import SIGN_LORDS, relationship
from .nakshatra import nakshatra_of
from .zodiac import degree_in_sign, sign_index

CONVENTION = "drik_panchang_v3"
UNVERIFIED = ["vashya", "yoni"]  # cells taken from a published table but not yet seen on Drik

# 0 Brahmin, 1 Kshatriya, 2 Vaishya, 3 Shudra (water, fire, earth, air signs)
VARNA_BY_SIGN = [1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0]

# 0 chatushpada, 1 manava, 2 jalachara, 3 vanachara, 4 keeta
def vashya_group(moon_lon: float) -> int:
    s, d = sign_index(moon_lon), degree_in_sign(moon_lon)
    if s in (0, 1):
        return 0
    if s in (2, 5, 6, 10):
        return 1
    if s in (3, 11):
        return 2
    if s == 4:
        return 3
    if s == 7:
        return 4
    if s == 8:  # Dhanu: first half human, second half quadruped
        return 1 if d < 15 else 0
    if s == 9:  # Makara: first half quadruped, second half water
        return 0 if d < 15 else 2
    raise AssertionError(s)


# VASHYA[bride][groom]; see the module docstring for where each cell comes from.
VASHYA = [
    [2.0, 1.0, 1.0, 0.0, 1.0],
    [1.0, 2.0, 0.5, 0.0, 0.0],
    [1.0, 0.5, 2.0, 1.0, 1.0],
    [0.0, 0.0, 1.0, 2.0, 0.0],
    [1.0, 1.0, 1.0, 0.0, 2.0],
]

YONI_ANIMALS = ["horse", "elephant", "sheep", "serpent", "dog", "cat", "rat", "cow",
                "buffalo", "tiger", "deer", "monkey", "mongoose", "lion"]
YONI_BY_NAKSHATRA = [0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1]
# YONI[bride][groom]. 4 = same, 0 = sworn enemies. From the published table at vedicmatch.in
# (bride rows), which agrees with every yoni score checked on Drik Panchang. Not symmetric in
# two pairs (elephant-buffalo, deer-buffalo); those cells are not checked on Drik.
YONI = [
    [4, 2, 3, 1, 2, 3, 3, 3, 0, 1, 3, 2, 2, 1],
    [2, 4, 2, 2, 2, 3, 2, 2, 2, 1, 2, 2, 2, 0],
    [3, 2, 4, 1, 2, 3, 2, 3, 3, 1, 3, 0, 3, 1],
    [1, 2, 1, 4, 1, 1, 1, 1, 2, 2, 1, 1, 0, 2],
    [2, 2, 2, 1, 4, 1, 1, 1, 2, 1, 0, 2, 1, 1],
    [3, 3, 3, 1, 1, 4, 0, 2, 2, 2, 2, 2, 2, 2],
    [3, 2, 2, 1, 1, 0, 4, 2, 2, 2, 2, 2, 2, 1],
    [3, 2, 3, 1, 1, 2, 2, 4, 3, 0, 2, 2, 2, 1],
    [0, 3, 3, 2, 2, 2, 2, 3, 4, 1, 2, 2, 2, 1],
    [1, 1, 1, 2, 1, 2, 2, 0, 1, 4, 1, 1, 2, 2],
    [3, 2, 3, 1, 0, 2, 2, 2, 3, 1, 4, 2, 2, 1],
    [2, 2, 0, 1, 2, 2, 2, 2, 2, 1, 2, 4, 2, 2],
    [2, 2, 3, 0, 1, 2, 2, 2, 2, 2, 2, 2, 4, 2],
    [1, 0, 1, 2, 1, 2, 1, 1, 1, 2, 1, 2, 2, 4],
]

# 0 deva, 1 manushya, 2 rakshasa
GANA_BY_NAKSHATRA = [0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0]
# GANA[bride][groom], all nine cells checked against Drik Panchang (2026-12-28).
GANA = [
    [6, 5, 1],
    [6, 6, 0],
    [0, 0, 6],
]

# 0 aadi, 1 madhya, 2 antya (zig-zag through the 27 nakshatras)
NADI_BY_NAKSHATRA = [0, 1, 2, 2, 1, 0] * 4 + [0, 1, 2]

MAITRI_SCORE = {
    ("friend", "friend"): 5.0,
    ("friend", "neutral"): 4.0,
    ("neutral", "neutral"): 3.0,
    ("friend", "enemy"): 1.0,
    ("neutral", "enemy"): 0.5,
    ("enemy", "enemy"): 0.0,
}


@dataclass
class Koota:
    name: str
    score: float
    max_score: float
    detail: dict


@dataclass
class MilanResult:
    total: float
    max_total: float
    kootas: list[Koota]
    nadi_dosha: bool
    bhakoot_dosha: bool
    convention: str
    unverified: list[str]
    note: str
    cancellations: list[dict]

    def to_dict(self):
        return asdict(self)


def _mutual_friends(a: str, b: str) -> bool:
    return a == b or (relationship(a, b) == "friend" and relationship(b, a) == "friend")


def dosha_cancellations(gs: int, bs: int, gn: int, bn: int, nadi_dosha: bool, bhakoot_dosha: bool) -> list[dict]:
    """Classical rules under which a Nadi or Bhakoot dosha is said to be cancelled.

    They are reported, not added to the score: like Drik Panchang, the score out of 36
    is the plain Ashtakoota total. Only rules that the sources state the same way are used;
    the lists of exempt nakshatras differ between texts and are left out.
    """
    out = []
    gl, bl = SIGN_LORDS[gs], SIGN_LORDS[bs]
    if nadi_dosha:
        if gs == bs and gn != bn:
            out.append({"dosha": "nadi", "rule": "same_sign_different_nakshatra", "source": "Jyotirnibandha"})
        elif gn == bn and gs != bs:
            out.append({"dosha": "nadi", "rule": "same_nakshatra_different_sign", "source": "Jyotirnibandha"})
        if _mutual_friends(gl, bl):
            out.append({"dosha": "nadi", "rule": "sign_lords_same_or_friends", "source": "Muhurta Ganapati"})
    if bhakoot_dosha and _mutual_friends(gl, bl):
        out.append({"dosha": "bhakoot", "rule": "sign_lords_same_or_friends", "source": "general rule (Muhurta texts)"})
    return out


def _tara_good(from_nak: int, to_nak: int) -> bool:
    count = (to_nak - from_nak) % 27 + 1  # inclusive count
    return count % 9 not in (3, 5, 7)  # vipat, pratyari, vadha


def ashtakoota(groom_moon_lon: float, bride_moon_lon: float) -> MilanResult:
    gs, bs = sign_index(groom_moon_lon), sign_index(bride_moon_lon)
    gn, bn = nakshatra_of(groom_moon_lon).index, nakshatra_of(bride_moon_lon).index
    kootas = []

    gv, bv = VARNA_BY_SIGN[gs], VARNA_BY_SIGN[bs]
    kootas.append(Koota("varna", 1.0 if gv <= bv else 0.0, 1, {"groom": gv, "bride": bv}))

    gw, bw = vashya_group(groom_moon_lon), vashya_group(bride_moon_lon)
    kootas.append(Koota("vashya", VASHYA[bw][gw], 2, {"groom": gw, "bride": bw}))

    t = 1.5 * _tara_good(bn, gn) + 1.5 * _tara_good(gn, bn)
    kootas.append(Koota("tara", t, 3, {}))

    gy, by = YONI_BY_NAKSHATRA[gn], YONI_BY_NAKSHATRA[bn]
    kootas.append(Koota("yoni", float(YONI[by][gy]), 4, {"groom": YONI_ANIMALS[gy], "bride": YONI_ANIMALS[by]}))

    gl, bl = SIGN_LORDS[gs], SIGN_LORDS[bs]
    if gl == bl:
        m = 5.0
    else:
        pair = sorted([relationship(gl, bl), relationship(bl, gl)], key=["friend", "neutral", "enemy"].index)
        m = MAITRI_SCORE[tuple(pair)]
    kootas.append(Koota("graha_maitri", m, 5, {"groom_lord": gl, "bride_lord": bl}))

    gg, bg = GANA_BY_NAKSHATRA[gn], GANA_BY_NAKSHATRA[bn]
    kootas.append(Koota("gana", float(GANA[bg][gg]), 6, {"groom": gg, "bride": bg}))

    d1 = (gs - bs) % 12 + 1
    d2 = (bs - gs) % 12 + 1
    bhakoot_bad = {d1, d2} in ({2, 12}, {5, 9}, {6, 8})
    kootas.append(Koota("bhakoot", 0.0 if bhakoot_bad else 7.0, 7, {"distance": [d1, d2]}))

    nadi_same = NADI_BY_NAKSHATRA[gn] == NADI_BY_NAKSHATRA[bn]
    kootas.append(Koota("nadi", 0.0 if nadi_same else 8.0, 8, {"groom": NADI_BY_NAKSHATRA[gn], "bride": NADI_BY_NAKSHATRA[bn]}))

    return MilanResult(
        total=sum(k.score for k in kootas),
        max_total=36.0,
        kootas=kootas,
        nadi_dosha=nadi_same,
        bhakoot_dosha=bhakoot_bad,
        convention=CONVENTION,
        unverified=list(UNVERIFIED),
        note="Cancellations of Nadi and Bhakoot dosha vary between traditions and are not applied to the score.",
        cancellations=dosha_cancellations(gs, bs, gn, bn, nadi_same, bhakoot_bad),
    )
