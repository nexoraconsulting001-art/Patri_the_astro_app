from datetime import date, datetime, timezone

import pytest

from patri_engine.api import InputError, birth_input, chart_json
from patri_engine.calculators import RASHI, SLUGS, calc_json, numerology_json
from patri_engine.kundli import compute_kundli
from patri_engine.transits import _saturn_sign, _saturn_signs, saturn_ingresses
from patri_engine.ephemeris import timescale
from patri_engine.yogas import manglik

from test_api import PARTNER, PROFILE

DAY = date(2026, 12, 27)


def _lines(out):
    return {l["label"]["en"]: l["value"] for l in out["lines"]}


@pytest.mark.parametrize("slug", SLUGS)
def test_every_calculator_answers_in_the_app_shape(slug):
    out = calc_json(slug, PROFILE, PARTNER, DAY)
    assert out["slug"] == slug and out["isSample"] is False and out["lines"]
    for l in out["lines"] + [{"label": n, "value": n} for n in out["notes"]]:
        assert l["label"]["en"] and l["label"]["hi"] and l["value"]["en"] and l["value"]["hi"]


def test_calculators_agree_with_the_chart():
    bi, known = birth_input(PROFILE)
    k = compute_kundli(bi)
    c = chart_json(PROFILE, k, known, DAY)
    assert _lines(calc_json("moon-sign", PROFILE, today=DAY))["Moon sign (Rashi)"]["hi"] == RASHI[c["rashi"]][1]
    assert _lines(calc_json("lagna", PROFILE, today=DAY))["Lagna (Ascendant)"]["hi"] == RASHI[c["lagna"]][1]
    d = _lines(calc_json("dasha", PROFILE, today=DAY))
    assert d["Current mahadasha"]["en"].startswith(c["current"]["maha"])
    assert d["Current antardasha"]["en"].startswith(c["current"]["antar"])
    assert _lines(calc_json("mangal-dosha", PROFILE, today=DAY))["Mangal dosha"]["en"] == ("Yes" if manglik(k).present else "No")


def test_unknown_time_has_no_lagna():
    p = {**PROFILE, "birth": {**PROFILE["birth"], "time": None, "timeUnknown": True}}
    out = calc_json("free-kundli", p, today=DAY)
    assert "Lagna (Ascendant)" not in _lines(out) and any("Birth time" in n["en"] for n in out["notes"])
    with pytest.raises(InputError):
        calc_json("lagna", p, today=DAY)


def test_numerology_digit_sums():
    out = _lines(numerology_json(date(1990, 5, 17)))
    assert out["Mulank (birth number)"]["en"] == "8"  # 1+7
    assert out["Bhagyank (destiny number)"]["en"] == "5"  # 1+7+0+5+1+9+9+0 = 32 -> 5
    assert _lines(numerology_json(date(2000, 1, 1)))["Bhagyank (destiny number)"]["en"] == "4"


def test_milan_calculator_matches_milan():
    out = calc_json("kundli-milan", PROFILE, PARTNER, DAY)
    assert _lines(out)["Total gunas"]["en"] == f"{out['milan']['total']:g} / 36"
    with pytest.raises(InputError):
        calc_json("kundli-milan", PROFILE, None, DAY)
    with pytest.raises(InputError):
        calc_json("nope", PROFILE, None, DAY)


def test_vectorised_saturn_scan_matches_the_exact_sign():
    import numpy as np
    ts = timescale()
    grid = np.arange(ts.utc(1900, 1, 1).tt, ts.utc(2050, 1, 1).tt, 97.3)
    assert list(_saturn_signs(ts.tt_jd(grid))) == [_saturn_sign(ts.tt_jd(x)) for x in grid]


def test_saturn_ingresses_are_exact_sign_changes():
    ts = timescale()
    for when, sign in saturn_ingresses(datetime(2000, 1, 1, tzinfo=timezone.utc), datetime(2012, 1, 1, tzinfo=timezone.utc)):
        t = ts.from_datetime(when)
        assert _saturn_sign(t) == sign
        assert _saturn_sign(ts.tt_jd(t.tt - 2 / 1440)) != sign


def test_http_calc_route():
    from fastapi.testclient import TestClient
    from patri_engine.api import create_app
    c = TestClient(create_app())
    r = c.post("/api/calc/nakshatra", json={"profile": PROFILE})
    assert r.status_code == 200 and r.json()["lines"][0]["label"]["en"] == "Birth nakshatra"
    assert c.post("/api/calc/kundli-milan", json={"profile": PROFILE, "partner": PARTNER}).status_code == 200
    assert c.post("/api/calc/unknown", json={"profile": PROFILE}).status_code == 422
