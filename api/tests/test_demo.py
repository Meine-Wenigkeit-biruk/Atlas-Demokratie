"""Demo-Zugang: feste Teams, Zurücksetzen, Schutz außerhalb des lokalen Netzes."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.seed import DEMO_CODE, DEMO_PIN, DEMO_TEAMS


def test_demo_reset_creates_fixed_logins(client: TestClient) -> None:
    res = client.post("/api/demo/reset")
    assert res.status_code == 200
    data = res.json()
    assert data["teacher"] == {"code": DEMO_CODE, "pin": DEMO_PIN}
    assert {t["token"] for t in data["teams"]} == {t for _, _, t in DEMO_TEAMS}

    # feste Token und Lehrkraft-PIN funktionieren wirklich
    token = data["teams"][0]["token"]
    assert client.get("/api/me", headers={"X-Session-Token": token}).status_code == 200
    assert client.post("/api/teacher/login", json={"code": DEMO_CODE, "pin": DEMO_PIN}).status_code == 200

    # zweites Zurücksetzen ist wiederholbar
    assert client.post("/api/demo/reset").status_code == 200


def test_demo_only_from_local_network(client: TestClient) -> None:
    res = client.get("/api/demo", headers={"X-Real-IP": "8.8.8.8"})
    assert res.status_code == 403
