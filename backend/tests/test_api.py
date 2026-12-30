from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_get_places_returns_contract_stub():
    resp = client.get("/api/places")
    assert resp.status_code == 200
    assert resp.json() == [
        {"id": "home", "en": "Home", "mr": "घर"},
        {"id": "station", "en": "Railway Station", "mr": "रेल्वे स्टेशन"},
    ]


def test_unknown_endpoint_uses_error_shape():
    resp = client.get("/api/does-not-exist")
    assert resp.status_code == 404
    body = resp.json()
    assert "error" in body
    assert "code" in body["error"]
    assert "message" in body["error"]
