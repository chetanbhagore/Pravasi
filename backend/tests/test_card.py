import json
from pathlib import Path

from fastapi.testclient import TestClient

from app import config
from app.card import build_card
from app.data import load_corridor
from app.main import app
from app.planner import compute_plan

MOCKS_DIR = Path(__file__).resolve().parent.parent.parent / "frontend" / "mocks"


def _repo():
    return load_corridor(config.DATA_PATH)


def test_template_card_matches_contract_and_mock_structure():
    expected = json.loads((MOCKS_DIR / "card.json").read_text(encoding="utf-8"))
    plan, route = compute_plan(
        _repo(), from_id="home", to_id="station", arrive_by="10:00", now="08:00"
    )
    card = build_card(plan, route, gemini_fn=lambda **_: None)
    data = card.model_dump()
    assert set(data.keys()) == set(expected.keys())
    assert data["title"] == expected["title"]
    assert data["lines"] == expected["lines"]
    assert data["switchLine"] == expected["switchLine"]
    assert data["sample"] is True
    assert data["sampleNote"] == expected["sampleNote"]
    assert data["source"] == "template"
    assert "०९:१०" in data["shareText"]
    assert "०८:३३" in data["shareText"]
    assert "ही नमुना माहिती आहे" in data["shareText"]


def test_gemini_reply_with_ascii_digit_rejected_uses_template():
    plan, route = compute_plan(
        _repo(), from_id="home", to_id="station", arrive_by="10:00", now="08:00"
    )
    card = build_card(
        plan,
        route,
        gemini_fn=lambda **_: {
            "lines": [
                "{{leaveBy}} वाजता घरून निघा.",
                "5 मिनिटे चालत {{stop}} वर जा.",
                "बस {{routeNo}} ची वाट पाहा.",
            ],
            "switchLine": "{{switchAt}} पर्यंत बस आली नाही तर रिक्षा घ्या.",
        },
    )
    assert card.source == "template"
    assert "०९:१०" in (card.switchLine or "")


def test_gemini_reply_with_devanagari_digit_rejected_uses_template():
    plan, route = compute_plan(
        _repo(), from_id="home", to_id="station", arrive_by="10:00", now="08:00"
    )
    card = build_card(
        plan,
        route,
        gemini_fn=lambda **_: {
            "lines": [
                "{{leaveBy}} वाजता घरून निघा.",
                "५ मिनिटे चालत {{stop}} वर जा.",
                "बस {{routeNo}} ची वाट पाहा.",
            ],
            "switchLine": "{{switchAt}} पर्यंत बस आली नाही तर रिक्षा घ्या.",
        },
    )
    assert card.source == "template"


def test_gemini_reply_with_unknown_placeholder_rejected():
    plan, route = compute_plan(
        _repo(), from_id="home", to_id="station", arrive_by="10:00", now="08:00"
    )
    card = build_card(
        plan,
        route,
        gemini_fn=lambda **_: {
            "lines": [
                "{{leaveBy}} वाजता निघा. {{fakeField}}",
                "बस {{routeNo}} घ्या.",
            ],
            "switchLine": "{{switchAt}} पर्यंत रिक्षा घ्या.",
        },
    )
    assert card.source == "template"


def test_gemini_valid_placeholder_reply_is_substituted_in_python():
    plan, route = compute_plan(
        _repo(), from_id="home", to_id="station", arrive_by="10:00", now="08:00"
    )
    card = build_card(
        plan,
        route,
        gemini_fn=lambda **_: {
            "lines": [
                "कृपया {{leaveBy}} वाजता निघा.",
                "थांबा: {{stop}}, खूण: {{landmark}}.",
                "बस {{routeNo}} पकडा आणि {{alight}} येथे उतरा.",
            ],
            "switchLine": "{{switchAt}} पर्यंत बस न आल्यास रिक्षा घ्या, अंदाजे ₹{{autoFare}}.",
        },
    )
    assert card.source == "gemini"
    assert card.lines[0] == "कृपया ०८:३३ वाजता निघा."
    assert card.switchLine == "०९:१० पर्यंत बस न आल्यास रिक्षा घ्या, अंदाजे ₹१५०."
    assert all("{{" not in line for line in card.lines)


def test_auto_modes_backup_only_tight_and_too_late():
    repo = _repo()
    for now_time in ("09:05", "09:25", "09:40"):
        plan, route = compute_plan(
            repo, from_id="home", to_id="station", arrive_by="10:00", now=now_time
        )
        card = build_card(plan, route, gemini_fn=lambda **_: None)
        assert card.source == "template"
        assert card.switchLine is None
        joined = " ".join(card.lines)
        assert "रिक्षा" in joined
        if plan.status == "TOO_LATE":
            assert "उशीर" in joined
            assert "१०:१०" in joined


def test_api_card_endpoint_works_without_key(monkeypatch):
    monkeypatch.setattr(config, "GEMINI_API_KEY", "")
    client = TestClient(app)
    resp = client.post(
        "/api/card",
        json={
            "from": "home",
            "to": "station",
            "arriveBy": "10:00",
            "now": "08:00",
            "lessWalking": False,
            "maxFare": None,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["source"] == "template"
    assert body["sample"] is True
    assert "०९:१०" in body["switchLine"]
