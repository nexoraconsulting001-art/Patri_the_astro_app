from datetime import datetime

BASE = "https://patri.test"
BIRTH = {"date": "1995-08-21", "time": "06:45", "timeUnknown": False, "place": "Pune, Maharashtra", "placeId": 1259229,
         "lat": 18.51957, "lon": 73.85535, "timeZone": "Asia/Kolkata"}


def ist(text: str) -> datetime:
    return datetime.fromisoformat(text + "+05:30")


def profile(name="Ananya", relation="self", gender="female", **birth) -> dict:
    return {"name": name, "relation": relation, "gender": gender, "birth": {**BIRTH, **birth}}
