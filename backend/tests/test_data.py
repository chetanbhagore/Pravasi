import json
from pathlib import Path

import pytest

from app import config
from app.data import load_corridor


def _sample_payload() -> dict:
    return json.loads(config.DATA_PATH.read_text(encoding="utf-8"))


def _write_json(tmp_path: Path, payload: dict) -> Path:
    file_path = tmp_path / "corridor.json"
    file_path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    return file_path


def test_loads_real_sample_corridor():
    repo = load_corridor(config.DATA_PATH)
    assert repo.sample is True
    assert repo.checked_at == "2026-12-30"
    place_ids = [p.id for p in repo.list_places()]
    assert len(place_ids) >= 20
    assert "home" in place_ids and "station" in place_ids
    assert repo.get_route("home", "station") is not None
    assert repo.get_route("station", "home") is not None
    assert repo.get_route("paithan_gate", "kranti") is not None


def test_missing_file_fails_with_clear_message(tmp_path: Path):
    with pytest.raises(ValueError, match="not found"):
        load_corridor(tmp_path / "missing.json")


def test_missing_required_field_fails(tmp_path: Path):
    payload = _sample_payload()
    del payload["routes"][0]["bus"]["routeNo"]
    with pytest.raises(ValueError, match="routeNo"):
        load_corridor(_write_json(tmp_path, payload))


def test_non_positive_time_fails(tmp_path: Path):
    payload = _sample_payload()
    payload["routes"][0]["bus"]["rideMin"] = 0
    with pytest.raises(ValueError, match="rideMin"):
        load_corridor(_write_json(tmp_path, payload))


def test_non_positive_auto_find_time_fails(tmp_path: Path):
    payload = _sample_payload()
    payload["routes"][0]["auto"]["findMin"] = -5
    with pytest.raises(ValueError, match="findMin"):
        load_corridor(_write_json(tmp_path, payload))


def test_unknown_place_reference_fails(tmp_path: Path):
    payload = _sample_payload()
    payload["routes"][0]["to"] = "nowhere_place"
    with pytest.raises(ValueError, match="unknown place 'nowhere_place'"):
        load_corridor(_write_json(tmp_path, payload))
