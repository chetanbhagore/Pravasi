from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_get_places_returns_contract_stub():
    resp = client.get("/api/places")
    assert resp.status_code == 200
    body = resp.json()
    assert len(body) >= 20
    assert {"id": "home", "en": "Home", "mr": "घर"} in body
    assert {"id": "station", "en": "Railway Station", "mr": "रेल्वे स्टेशन"} in body
    assert all(set(item.keys()) == {"id", "en", "mr"} for item in body)


def test_unknown_endpoint_uses_error_shape():
    resp = client.get("/api/does-not-exist")
    assert resp.status_code == 404
    body = resp.json()
    assert "error" in body
    assert "code" in body["error"]
    assert "message" in body["error"]
