"""Yogas, doshas and Ashtakoota checked against hand-worked cases."""

import pytest

from patri_engine.chart import BodyPosition, Chart
from patri_engine.kundli import build_kundli
from patri_engine.milan import (
    GANA_BY_NAKSHATRA, NADI_BY_NAKSHATRA, YONI, YONI_BY_NAKSHATRA, ashtakoota, vashya_group,
)
from patri_engine.yogas import find_yogas, kaal_sarp, manglik
from patri_engine.zodiac import SIGNS
from datetime import datetime, timezone

NAMES = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "rahu"]


def make_kundli(lagna_lon, **lons):
    """Kundli from hand-placed sidereal longitudes (degrees)."""
    def pos(name, lon, speed=1.0):
        lon %= 360
        s = int(lon // 30)
        return BodyPosition(name, lon, s, SIGNS[s][0], lon - 30 * s, speed, speed < 0)

    bodies = [pos(n, lons[n]) for n in NAMES]
    bodies.append(pos("ketu", lons["rahu"] + 180))
    chart = Chart("test", {}, "2000-01-01T00:00:00Z", 0.0, 24.0, pos("lagna", lagna_lon, 0.0), bodies)
    return build_kundli(chart, datetime(2000, 1, 1, tzinfo=timezone.utc))


BASE = dict(sun=15, moon=105, mercury=20, venus=50, mars=200, jupiter=250, saturn=320, rahu=80)


def keys(k):
    return {y.key for y in find_yogas(k)}


def test_gajakesari_and_budhaditya():
    k = make_kundli(5, **{**BASE, "moon": 15, "jupiter": 285})  # Jupiter 10th from Moon (Aries -> Capricorn)
    ys = keys(k)
    assert "gajakesari" in ys
    assert "budhaditya" in ys  # Sun and Mercury both in Aries


def test_no_gajakesari_when_jupiter_not_in_kendra():
    k = make_kundli(5, **{**BASE, "moon": 15, "jupiter": 45})  # 2nd from Moon
    assert "gajakesari" not in keys(k)


def test_pancha_mahapurusha():
    # Lagna Aries; Jupiter exalted in Cancer = 4th house -> Hamsa.
    k = make_kundli(5, **{**BASE, "jupiter": 95})
    assert "hamsa_mahapurusha" in keys(k)
    # Saturn in own Capricorn = 10th from Aries lagna -> Shasha.
    k = make_kundli(5, **{**BASE, "saturn": 280})
    assert "shasha_mahapurusha" in keys(k)


def test_moon_yogas():
    # Moon in Cancer; Venus in Leo (2nd) only -> Sunapha.
    k = make_kundli(5, sun=200, moon=100, mercury=210, venus=130, mars=230, jupiter=250, saturn=320, rahu=10)
    assert "sunapha" in keys(k)
    # Planets in 2nd and 12th from Moon -> Durudhara.
    k = make_kundli(5, sun=200, moon=100, mercury=210, venus=130, mars=70, jupiter=250, saturn=320, rahu=10)
    assert "durudhara" in keys(k)


def test_kemadruma_and_its_cancellation():
    # Moon in Aries; no Mars-Saturn planet in 2nd/12th or kendra from Moon.
    lons = dict(sun=40, moon=10, mercury=70, venus=130, mars=140, jupiter=250, saturn=310, rahu=300)
    assert "kemadruma" in keys(make_kundli(5, **lons))
    lons["saturn"] = 190  # Libra = 7th from Moon cancels it
    assert "kemadruma" not in keys(make_kundli(5, **lons))


def test_parivartana_and_yogakaraka():
    # Mars in Taurus (Venus's sign), Venus in Aries (Mars's sign).
    k = make_kundli(5, **{**BASE, "mars": 40, "venus": 10})
    assert any(y.key == "parivartana" and set(y.planets) == {"mars", "venus"} for y in find_yogas(k))
    # Taurus lagna: Saturn rules 9th (Capricorn) and 10th (Aquarius) -> yogakaraka.
    k = make_kundli(35, **BASE)
    assert any(y.key == "yogakaraka" and y.planets == ["saturn"] for y in find_yogas(k))


def test_raja_yoga_kendra_trikona_lords_together():
    # Aries lagna: Sun rules 5th, Moon rules 4th; both in Gemini.
    k = make_kundli(5, **{**BASE, "sun": 70, "moon": 75})
    assert any(y.key == "raja_yoga" and set(y.planets) == {"sun", "moon"} for y in find_yogas(k))


def test_viparita_raja():
    # Aries lagna: 6th lord Mercury in Virgo (6th) -> Harsha.
    k = make_kundli(5, **{**BASE, "mercury": 160, "sun": 150})
    assert "harsha_viparita_raja" in keys(k)


def test_manglik():
    k = make_kundli(5, **{**BASE, "mars": 190})  # Libra = 7th from Aries lagna
    d = manglik(k)
    assert d.present and d.detail["from_lagna"]
    k = make_kundli(5, **{**BASE, "mars": 70, "moon": 160})  # 3rd from lagna, 10th from Moon
    assert not manglik(k).present


def test_kaal_sarp():
    lons = dict(sun=10, moon=20, mercury=30, venus=40, mars=50, jupiter=60, saturn=70, rahu=5)
    assert kaal_sarp(make_kundli(5, **lons)).present
    lons["saturn"] = 300
    assert not kaal_sarp(make_kundli(5, **lons)).present


# --- Ashtakoota -----------------------------------------------------------

def test_tables_are_consistent():
    assert len(YONI_BY_NAKSHATRA) == len(GANA_BY_NAKSHATRA) == len(NADI_BY_NAKSHATRA) == 27
    for i in range(14):
        assert YONI[i][i] == 4
        for j in range(14):
            # Symmetric except elephant-buffalo and deer-buffalo, as in the published table.
            if {i, j} not in ({1, 8}, {10, 8}):
                assert YONI[i][j] == YONI[j][i], (i, j)
    # Sworn enemies score 0.
    for a, b in [(0, 8), (1, 13), (2, 11), (3, 12), (4, 10), (5, 6), (7, 9)]:
        assert YONI[a][b] == 0 and YONI[b][a] == 0


def test_vashya_half_signs():
    assert vashya_group(245) == 1  # Dhanu 5: human
    assert vashya_group(260) == 0  # Dhanu 20: quadruped
    assert vashya_group(275) == 0  # Makara 5: quadruped
    assert vashya_group(290) == 2  # Makara 20: water


def test_same_nakshatra_pair():
    # Same Moon position: same nadi (0), same sign (bhakoot 7), same lord (5).
    r = ashtakoota(45.0, 45.0)
    s = {k.name: k.score for k in r.kootas}
    assert s["nadi"] == 0 and r.nadi_dosha
    assert s["bhakoot"] == 7 and not r.bhakoot_dosha
    assert s["graha_maitri"] == 5
    assert s["yoni"] == 4
    assert s["tara"] == 3  # count 1 (janma) both ways
    assert r.max_total == 36 and 0 <= r.total <= 36


def test_bhakoot_and_maitri_rules():
    # Groom Moon in Aries, bride in Taurus: 2/12 -> bhakoot 0.
    r = ashtakoota(5.0, 35.0)
    s = {k.name: k.score for k in r.kootas}
    assert s["bhakoot"] == 0 and r.bhakoot_dosha
    # Mars (Aries) vs Venus (Taurus): both neutral to each other -> 3.
    assert s["graha_maitri"] == 3
    # Groom Leo (Sun), bride Cancer (Moon): mutual friends -> 5; 12/2 -> bhakoot 0.
    s = {k.name: k.score for k in ashtakoota(125.0, 95.0).kootas}
    assert s["graha_maitri"] == 5 and s["bhakoot"] == 0
    # Groom Cancer (Moon) vs bride Gemini (Mercury): Moon->Mercury friend, Mercury->Moon enemy -> 1.
    assert {k.name: k.score for k in ashtakoota(95.0, 65.0).kootas}["graha_maitri"] == 1


def test_varna_direction():
    # Groom Cancer (Brahmin), bride Aries (Kshatriya) -> 1; reversed -> 0.
    assert {k.name: k.score for k in ashtakoota(95.0, 5.0).kootas}["varna"] == 1
    assert {k.name: k.score for k in ashtakoota(5.0, 95.0).kootas}["varna"] == 0


def test_result_flags_unverified_tables():
    r = ashtakoota(5.0, 200.0)
    assert r.unverified and "vashya" in r.unverified


def test_tables_match_drik_panchang_where_checked():
    import json
    from pathlib import Path
    from patri_engine.milan import GANA, VASHYA, YONI_ANIMALS
    ref = json.loads((Path(__file__).parent / "reference" / "drik_milan.json").read_text())
    vg = {"Chatushpada": 0, "Manava": 1, "Jalachara": 2, "Vanachara": 3, "Keet": 4}
    an = {a.title(): i for i, a in enumerate(YONI_ANIMALS)} | {"Hare": YONI_ANIMALS.index("deer")}
    gg = {"Deva": 0, "Manava": 1, "Rakshasa": 2}
    for s, boy, girl in ref["vashya"]:
        assert VASHYA[vg[girl]][vg[boy]] == s, (boy, girl)
    for s, boy, girl in ref["yoni"]:
        assert YONI[an[girl]][an[boy]] == s, (boy, girl)
    for s, boy, girl in ref["gana"]:
        assert GANA[gg[girl]][gg[boy]] == s, (boy, girl)


def test_dosha_cancellations():
    from patri_engine.milan import dosha_cancellations
    # Same sign (Aries), different nakshatras with the same nadi: Ashwini (0) and Krittika... use index pairs directly.
    c = dosha_cancellations(0, 0, 0, 2, True, False)
    assert {x["rule"] for x in c} == {"same_sign_different_nakshatra", "sign_lords_same_or_friends"}
    # Same nakshatra (Krittika, 2) across two signs (Aries 0 / Taurus 1): Mars and Venus are not friends.
    assert [x["rule"] for x in dosha_cancellations(0, 1, 2, 2, True, False)] == ["same_nakshatra_different_sign"]
    # Bhakoot 6/8 Aries-Scorpio: same lord Mars -> cancelled; Aries-Virgo: Mars/Mercury not friends -> not.
    assert dosha_cancellations(0, 7, 0, 20, False, True)[0]["dosha"] == "bhakoot"
    assert dosha_cancellations(0, 5, 0, 12, False, True) == []
    assert dosha_cancellations(0, 0, 0, 2, False, False) == []


def test_milan_note_says_why():
    from patri_engine.api import milan_note
    r = ashtakoota(5.0, 20.0)  # both Moons in Aries: Ashwini and Bharani
    note = milan_note(r)
    assert ("cancelled" in note) == bool(r.cancellations)
    assert "out of 36" in note or note == "No Nadi or Bhakoot dosha."
