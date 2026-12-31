import json
from datetime import date
from pathlib import Path

import pytest

from patri_engine.api import InputError, birth_input, milan_json, today_json

PROFILE = {"id": "p1", "name": "Test", "gender": "male",
           "birth": {"date": "1990-05-17", "time": "10:00", "timeUnknown": False, "place": "New Delhi",
                     "lat": 28.61, "lon": 77.21, "timeZone": "Asia/Kolkata"}}
PARTNER = {"id": "p2", "name": "Partner", "gender": "female",
           "birth": {"date": "1992-11-03", "time": "06:30", "timeUnknown": False, "place": "Pune",
                     "lat": 18.52, "lon": 73.86, "timeZone": "Asia/Kolkata"}}
APP_VERSES = Path(__file__).resolve().parents[2] / "src" / "data" / "verses.generated.json"


def test_unknown_birth_time_uses_noon_and_no_lagna():
    p = {**PROFILE, "birth": {**PROFILE["birth"], "time": None, "timeUnknown": True}}
    bi, known = birth_input(p)
    assert not known and bi.birth_time.hour == 12
    out = today_json(p, date(2026, 12, 23))
    assert out["chart"]["lagna"] is None
    with pytest.raises(InputError):
        birth_input({"birth": {"date": "1990-05-17"}})


def test_today_matches_the_app_shapes():
    out = today_json(PROFILE, date(2026, 12, 23))
    c = out["chart"]
    assert c["isSample"] is False and 0 <= c["rashi"] < 12 and 0 <= c["nakshatra"] < 27
    assert [g["graha"] for g in c["grahas"]] == ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"]
    assert all(1 <= g["house"] <= 12 and 1 <= g["pada"] <= 4 for g in c["grahas"])
    assert c["mahadasha"][0]["start"] == "1990-05-17" and len(c["mahadasha"]) >= 9
    r = out["rashifal"]
    assert r["text"]["en"] and r["text"]["hi"] and r["why"]["hi"] and r["mood"]["hi"]
    p = out["panchang"]
    assert p["tithi"] and p["vara"] == "Budhvar" and "–" in p["rahuKaal"]
    g = out["guidance"]
    library = {v["id"] for v in json.loads(APP_VERSES.read_text(encoding="utf-8"))}
    assert g["ramId"] in library and g["krishnaId"] in library
    assert out["highlights"][0]["ruleId"].startswith("transit.moon.moon")


def test_milan_is_the_same_whichever_order_the_couple_is_given():
    one = milan_json(PROFILE, PARTNER)
    two = milan_json(PARTNER, PROFILE)
    assert one["total"] == two["total"] and one["max"] == 36
    assert [p["name"] for p in one["parts"]] == ["Varna", "Vashya", "Tara", "Yoni", "Graha Maitri", "Gana", "Bhakoot", "Nadi"]
    assert sum(p["score"] for p in one["parts"]) == one["total"]


def test_app_verse_library_is_up_to_date():
    import importlib.util
    spec = importlib.util.spec_from_file_location("export", Path(__file__).resolve().parents[1] / "scripts" / "export_app_verses.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    assert APP_VERSES.read_text(encoding="utf-8") == mod.build(), "run python scripts/export_app_verses.py"


def test_http_endpoints():
    fastapi = pytest.importorskip("fastapi")
    from fastapi.testclient import TestClient
    from patri_engine.api import create_app

    client = TestClient(create_app())
    assert client.get("/api/health").json()["ok"] is True
    r = client.post("/api/today", json={"profile": PROFILE, "day": "2026-12-23", "recentVerseIds": []})
    assert r.status_code == 200 and r.json()["chart"]["isSample"] is False
    assert client.post("/api/chart", json={"profile": PROFILE}).json()["rashi"] == r.json()["chart"]["rashi"]
    assert client.post("/api/milan", json={"a": PROFILE, "b": PARTNER}).status_code == 200
    assert client.post("/api/today", json={"profile": PROFILE, "day": "23-12-2026"}).status_code == 422
    assert client.post("/api/chart", json={"profile": {"birth": {}}}).status_code == 422
