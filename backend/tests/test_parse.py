import pytest
from fastapi.testclient import TestClient

from app import config
from app.data import load_corridor
from app.main import app
from app.parse import parse_trip_text


def _repo():
    return load_corridor(config.DATA_PATH)


def test_fallback_marathi_contract_example():
    res = parse_trip_text(
        "आईला १० पर्यंत घरून स्टेशनला जायचं आहे, जास्त चालता येत नाही",
        _repo(),
        gemini_fn=lambda **_: None,
    )
    assert res.model_dump(by_alias=True) == {
        "from": "home",
        "to": "station",
        "arriveBy": "10:00",
        "lessWalking": True,
        "maxFare": None,
        "missing": [],
        "source": "fallback",
        "wheelchairMode": False,
        "avoidStairs": False,
        "fewerTransfers": False,
        "visualAssistance": False,
        "hearingAssistance": False,
        "stopNeed": None,
        "stopArea": None,
    }


def test_fallback_extracts_midway_errand_and_area():
    res = parse_trip_text(
        "CIDCO to Railway Station by 18:30, buy food near Kranti Chowk",
        _repo(),
        gemini_fn=lambda **_: None,
    )
    assert res.from_id == "cidco"
    assert res.to_id == "station"
    assert res.arriveBy == "18:30"
    assert res.stopNeed == "food"
    assert res.stopArea == "kranti"


def test_fallback_english_with_budget_and_hhmm():
    res = parse_trip_text(
        "From home to railway station by 10:30, budget ₹120",
        _repo(),
        gemini_fn=lambda **_: None,
    )
    assert res.from_id == "home"
    assert res.to_id == "station"
    assert res.arriveBy == "10:30"
    assert res.maxFare == 120
    assert res.lessWalking is False
    assert res.missing == []
    assert res.source == "fallback"


def test_fallback_leaves_ambiguous_places_null():
    res = parse_trip_text(
        "home station 10 am",
        _repo(),
        gemini_fn=lambda **_: None,
    )
    assert res.from_id is None
    assert res.to_id is None
    assert res.arriveBy == "10:00"
    assert "from" in res.missing and "to" in res.missing


def test_fallback_single_ambiguous_place_stays_null():
    res = parse_trip_text(
        "station 9:15",
        _repo(),
        gemini_fn=lambda **_: None,
    )
    assert res.from_id is None
    assert res.to_id is None
    assert res.arriveBy == "09:15"


def test_gemini_valid_response_used():
    res = parse_trip_text(
        "anything valid",
        _repo(),
        gemini_fn=lambda **_: {
            "from": "home",
            "to": "station",
            "arriveBy": "09:45",
            "lessWalking": True,
            "maxFare": 100,
        },
    )
    assert res.source == "gemini"
    assert res.from_id == "home"
    assert res.to_id == "station"
    assert res.arriveBy == "09:45"
    assert res.lessWalking is True
    assert res.maxFare == 100
    assert res.missing == []


def test_gemini_unknown_place_or_bad_time_falls_back():
    bad_place = parse_trip_text(
        "From home to station by 10:00",
        _repo(),
        gemini_fn=lambda **_: {
            "from": "home",
            "to": "unknown_id",
            "arriveBy": "10:00",
            "lessWalking": False,
            "maxFare": None,
        },
    )
    assert bad_place.source == "fallback"
    assert bad_place.to_id == "station"

    bad_time = parse_trip_text(
        "From home to station by 10:00",
        _repo(),
        gemini_fn=lambda **_: {
            "from": "home",
            "to": "station",
            "arriveBy": "25:00",
            "lessWalking": False,
            "maxFare": None,
        },
    )
    assert bad_time.source == "fallback"
    assert bad_time.arriveBy == "10:00"


def test_parse_input_limit_and_empty_rejected():
    with pytest.raises(ValueError, match="300"):
        parse_trip_text("a" * 301, _repo(), gemini_fn=lambda **_: None)

    client = TestClient(app)
    resp_empty = client.post("/api/parse", json={"text": "   "})
    assert resp_empty.status_code == 400
    assert resp_empty.json()["error"]["code"] == "INVALID_INPUT"

    resp_long = client.post("/api/parse", json={"text": "x" * 301})
    assert resp_long.status_code == 400
    assert resp_long.json()["error"]["code"] == "INVALID_INPUT"


def test_api_parse_works_without_key(monkeypatch):
    monkeypatch.setattr(config, "GEMINI_API_KEY", "")
    client = TestClient(app)
    resp = client.post(
        "/api/parse",
        json={"text": "आईला १० पर्यंत घरून स्टेशनला जायचं आहे, जास्त चालता येत नाही"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["source"] == "fallback"
    assert data["from"] == "home"
    assert data["to"] == "station"
    assert data["arriveBy"] == "10:00"
    assert data["lessWalking"] is True


def test_parse_extracts_multilingual_accessibility_preferences():
    r_en = parse_trip_text(
        "Show me a wheelchair route with fewer transfers",
        _repo(),
        gemini_fn=lambda **_: None,
    )
    assert r_en.wheelchairMode is True
    assert r_en.fewerTransfers is True

    r_hi = parse_trip_text(
        "मुझे सीढ़ियों से बचने वाला रास्ता चाहिए",
        _repo(),
        gemini_fn=lambda **_: None,
    )
    assert r_hi.avoidStairs is True

    r_mr = parse_trip_text(
        "मला कमी चालावं लागेल असा मार्ग दाखवा",
        _repo(),
        gemini_fn=lambda **_: None,
    )
    assert r_mr.lessWalking is True


def test_parse_marathi_pasun_and_word_hour():
    res = parse_trip_text(
        "सिडको पासून गुलमंडीला पाच वाजेपर्यंत",
        _repo(),
        gemini_fn=lambda **_: None,
    )
    assert res.from_id == "cidco"
    assert res.to_id == "gulmandi"
    assert res.arriveBy == "05:00"
    assert res.missing == []
