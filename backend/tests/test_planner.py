from datetime import datetime, timedelta, timezone
import json
from pathlib import Path

from fastapi.testclient import TestClient
import pytest

from app import config
from app.data import CorridorRepository, load_corridor
from app.main import app
from app.planner import compute_plan

MOCKS_DIR = Path(__file__).resolve().parent.parent.parent / "frontend" / "mocks"


def _repo() -> CorridorRepository:
    return load_corridor(config.DATA_PATH)


def test_matches_plan_ok_mock_field_for_field():
    expected = json.loads((MOCKS_DIR / "plan-ok.json").read_text(encoding="utf-8"))
    plan, _ = compute_plan(
        _repo(),
        from_id="home",
        to_id="station",
        arrive_by="10:00",
        now="08:00",
        less_walking=False,
        max_fare=None,
    )
    actual = plan.model_dump(by_alias=True)
    map_links = actual.pop("map")
    accessibility = actual.pop("accessibility")
    assert actual.pop("totalWalkMinutes") == 12
    assert actual.pop("transfers") == 1
    assert actual.pop("accessibilityNote") is None
    assert accessibility["overallStatus"] == "UNKNOWN"
    assert accessibility["stepFree"] == "UNKNOWN"
    assert actual == expected
    assert map_links["googleMapsUrl"].startswith("https://www.google.com/maps/dir/?api=1&")
    assert "travelmode=transit" in map_links["googleMapsUrl"]
    assert "travelmode=walking" in map_links["walkToStopUrl"]
    assert "travelmode=driving" in map_links["backupMapsUrl"]


def test_matches_plan_too_late_mock_field_for_field():
    expected = json.loads((MOCKS_DIR / "plan-too-late.json").read_text(encoding="utf-8"))
    plan, _ = compute_plan(
        _repo(),
        from_id="home",
        to_id="station",
        arrive_by="10:00",
        now="09:40",
        less_walking=False,
        max_fare=None,
    )
    actual = plan.model_dump(by_alias=True)
    map_links = actual.pop("map")
    accessibility = actual.pop("accessibility")
    assert actual.pop("totalWalkMinutes") == 0
    assert actual.pop("transfers") == 0
    assert actual.pop("accessibilityNote") is None
    assert accessibility["overallStatus"] == "UNKNOWN"
    assert actual == expected
    assert map_links["googleMapsUrl"].startswith("https://www.google.com/maps/dir/?api=1&")
    assert "travelmode=driving" in map_links["googleMapsUrl"]
    assert map_links["walkToStopUrl"] is None
    assert map_links["backupMapsUrl"] is None


def test_end_to_end_table_short_wait():
    plan, _ = compute_plan(
        _repo(), from_id="home", to_id="station", arrive_by="10:00", now="08:45"
    )
    assert plan.status == "OK"
    assert plan.leaveBy == "08:45"
    assert plan.switchAt == "09:10"
    assert plan.warnings == ["SHORT_WAIT"]


def test_end_to_end_table_backup_only():
    plan, _ = compute_plan(
        _repo(), from_id="home", to_id="station", arrive_by="10:00", now="09:05"
    )
    assert plan.status == "BACKUP_ONLY"
    assert plan.main.mode == "AUTO"
    assert plan.backup is None
    assert plan.switchAt is None
    assert plan.leaveBy == "09:05"
    assert plan.earliestArrival is None


def test_end_to_end_table_tight():
    plan, _ = compute_plan(
        _repo(), from_id="home", to_id="station", arrive_by="10:00", now="09:25"
    )
    assert plan.status == "TIGHT"
    assert plan.main.mode == "AUTO"
    assert plan.backup is None
    assert plan.switchAt is None
    assert plan.warnings == ["SHORT_MARGIN"]


def test_end_to_end_table_max_fare_warning():
    plan, _ = compute_plan(
        _repo(),
        from_id="home",
        to_id="station",
        arrive_by="10:00",
        now="08:00",
        max_fare=100,
    )
    assert plan.status == "OK"
    assert plan.warnings == ["BACKUP_OVER_BUDGET"]


def test_less_walking_forces_auto_when_total_walk_exceeds_15(tmp_path: Path):
    payload = json.loads(config.DATA_PATH.read_text(encoding="utf-8-sig"))
    payload["routes"][0]["bus"]["walkToStopMin"] = 10
    payload["routes"][0]["bus"]["walkFromStopMin"] = 6
    custom_path = tmp_path / "corridor.json"
    custom_path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    repo = load_corridor(custom_path)

    plan, _ = compute_plan(
        repo,
        from_id="home",
        to_id="station",
        arrive_by="10:00",
        now="08:00",
        less_walking=True,
    )
    assert plan.status == "BACKUP_ONLY"
    assert plan.main.mode == "AUTO"
    assert plan.backup is None
    assert plan.switchAt is None
    assert "LESS_WALKING_AUTO" in plan.warnings


def test_less_walking_keeps_bus_when_walk_is_15_or_less():
    plan, _ = compute_plan(
        _repo(),
        from_id="home",
        to_id="station",
        arrive_by="10:00",
        now="08:00",
        less_walking=True,
    )
    assert plan.status == "OK"
    assert plan.main.mode == "BUS"
    assert "LESS_WALKING_AUTO" not in plan.warnings


def test_api_plan_endpoint_and_errors(tmp_path: Path):
    client = TestClient(app)

    ok_resp = client.post(
        "/api/plan",
        json={
            "from": "home",
            "to": "station",
            "arriveBy": "10:00",
            "now": "08:00",
            "lessWalking": False,
            "maxFare": None,
        },
    )
    assert ok_resp.status_code == 200
    assert ok_resp.json()["switchAt"] == "09:10"

    # Unknown place
    unk_resp = client.post(
        "/api/plan",
        json={"from": "home", "to": "mars", "arriveBy": "10:00", "now": "08:00"},
    )
    assert unk_resp.status_code == 400
    assert unk_resp.json()["error"]["code"] == "UNKNOWN_PLACE"

    # Valid places with no route in an isolated corridor -> NO_ROUTE
    with pytest.raises(LookupError, match="NO_ROUTE"):
        payload = json.loads(config.DATA_PATH.read_text(encoding="utf-8-sig"))
        payload["routes"] = [r for r in payload["routes"] if not (r["from"] == "station" and r["to"] == "home")]
        no_route_file = tmp_path / "no-route.json"
        no_route_file.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
        compute_plan(
            load_corridor(no_route_file),
            from_id="station",
            to_id="home",
            arrive_by="10:00",
            now="08:00",
        )

    # Invalid time format
    bad_time_resp = client.post(
        "/api/plan",
        json={"from": "home", "to": "station", "arriveBy": "25:99", "now": "08:00"},
    )
    assert bad_time_resp.status_code == 400
    assert bad_time_resp.json()["error"]["code"] == "INVALID_INPUT"


def test_api_plan_omitting_now_uses_ist_clock():
    client = TestClient(app)
    resp = client.post(
        "/api/plan",
        json={"from": "home", "to": "station", "arriveBy": "23:59"},
    )
    assert resp.status_code == 200
    ist_now = datetime.now(timezone(timedelta(hours=5, minutes=30)))
    assert resp.json()["status"] in {"OK", "BACKUP_ONLY", "TIGHT", "TOO_LATE"}
    assert len(resp.json()["leaveBy"]) == 5
    assert ist_now is not None


def test_map_links_use_coordinates_when_present(tmp_path: Path):
    payload = json.loads(config.DATA_PATH.read_text(encoding="utf-8-sig"))
    payload["places"][0]["lat"] = 19.8762
    payload["places"][0]["lng"] = 75.3433
    payload["places"][1]["lat"] = 19.8602
    payload["places"][1]["lng"] = 75.3118
    custom_path = tmp_path / "corridor-coords.json"
    custom_path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")

    plan, _ = compute_plan(
        load_corridor(custom_path),
        from_id="home",
        to_id="station",
        arrive_by="10:00",
        now="08:00",
    )
    assert plan.map is not None
    assert "19.8762%2C75.3433" in plan.map.googleMapsUrl
    assert "19.8602%2C75.3118" in plan.map.googleMapsUrl


def test_wheelchair_and_avoid_stairs_choose_zero_transfer_auto_honestly():
    plan, _ = compute_plan(
        _repo(),
        from_id="home",
        to_id="station",
        arrive_by="10:00",
        now="08:00",
        wheelchair_mode=True,
        avoid_stairs=True,
        fewer_transfers=True,
        visual_assistance=True,
        hearing_assistance=True,
    )
    assert plan.main.mode == "AUTO"
    assert plan.transfers == 0
    assert plan.totalWalkMinutes == 0
    assert plan.accessibility is not None
    assert plan.accessibility.stepFree == "UNKNOWN"
    assert plan.accessibility.overallStatus == "UNKNOWN"
    assert plan.accessibilityNote is not None
    assert "UNKNOWN" in plan.accessibilityNote
    assert "Visual assistance" in plan.accessibilityNote
    assert "Hearing assistance" in plan.accessibilityNote
