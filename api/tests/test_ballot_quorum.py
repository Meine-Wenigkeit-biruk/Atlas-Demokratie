"""Geheime Abstimmung (keine Doppelstimmen, Ergebnis erst nach Schließen) und Quorum."""

from __future__ import annotations

from typing import Any

from sqlalchemy import inspect, text


def _proposal(client: Any, kit: Any, quorum: int = 2) -> dict[str, Any]:
    cls = kit.classroom("4b")
    client.post(
        f"/api/classrooms/{cls['code']}/settings", headers={"X-Teacher-Pin": cls["pin"]}, json={"level5_open": True}
    )
    teams = [
        kit.team(cls["code"], "fuchs", "rot"),
        kit.team(cls["code"], "eule", "blau"),
        kit.team(cls["code"], "igel", "gelb"),
    ]
    h = {"X-Session-Token": teams[0]["token"]}
    p = client.post(
        "/api/proposals",
        headers=h,
        json={
            "title": "Zebrastreifen",
            "problem": "Die Straße ist gefährlich.",
            "wish": "Wir wollen einen Zebrastreifen.",
            "quorum": quorum,
        },
    )
    assert p.status_code == 201, p.text
    pid = p.json()["id"]
    r = client.post(f"/api/proposals/{pid}/level", headers=h, json={"level": "kommune", "confirm": True})
    assert r.json()["accepted"] is True
    return {"id": pid, "cls": cls, "teams": teams}


def test_secret_ballot_blocks_double_votes_and_hides_result(client, kit, test_engine) -> None:  # type: ignore[no-untyped-def]
    ctx = _proposal(client, kit)
    pid, pin = ctx["id"], {"X-Teacher-Pin": ctx["cls"]["pin"]}
    t1, t2, t3 = (t["token"] for t in ctx["teams"])

    assert client.post(f"/api/proposals/{pid}/poll/open", headers={"X-Teacher-Pin": "0000"}).status_code == 403
    assert client.post(f"/api/proposals/{pid}/poll/open", headers=pin).status_code == 200

    assert (
        client.post(
            f"/api/proposals/{pid}/poll/vote", headers={"X-Session-Token": t1}, json={"choice": "yes"}
        ).status_code
        == 200
    )
    again = client.post(f"/api/proposals/{pid}/poll/vote", headers={"X-Session-Token": t1}, json={"choice": "no"})
    assert again.status_code == 409  # Doppelstimme abgelehnt
    client.post(f"/api/proposals/{pid}/poll/vote", headers={"X-Session-Token": t2}, json={"choice": "yes"})
    client.post(f"/api/proposals/{pid}/poll/vote", headers={"X-Session-Token": t3}, json={"choice": "no"})

    open_view = client.get(f"/api/proposals/{pid}", headers={"X-Session-Token": t1}).json()
    assert open_view["result"] is None  # Ergebnis erst nach dem Schließen
    assert open_view["poll"]["votes_cast"] == 3 and open_view["my_vote_cast"] is True

    closed = client.post(f"/api/proposals/{pid}/poll/close", headers=pin).json()
    assert closed["result"] == {"yes": 2, "no": 1, "abstain": 0, "passed": True}
    assert closed["proposal"]["status"] == "open_for_support"
    late = client.post(f"/api/proposals/{pid}/poll/vote", headers={"X-Session-Token": t1}, json={"choice": "yes"})
    assert late.status_code in (409,)

    # Datenschutz: die Tabelle ballot hat KEINE Spalte, die auf ein Team verweist
    cols = {c["name"] for c in inspect(test_engine).get_columns("ballot")}
    assert not {"team_id", "device_token", "session_token"} & cols
    with test_engine.connect() as conn:
        hashes = [r[0] for r in conn.execute(text("SELECT voter_hash FROM ballot"))]
    assert len(hashes) == 3 and all(t not in h for h in hashes for t in (t1, t2, t3))


def test_tie_or_no_votes_do_not_reach_the_wall(client, kit) -> None:  # type: ignore[no-untyped-def]
    ctx = _proposal(client, kit)
    pid, pin = ctx["id"], {"X-Teacher-Pin": ctx["cls"]["pin"]}
    client.post(f"/api/proposals/{pid}/poll/open", headers=pin)
    client.post(
        f"/api/proposals/{pid}/poll/vote", headers={"X-Session-Token": ctx["teams"][0]["token"]}, json={"choice": "yes"}
    )
    client.post(
        f"/api/proposals/{pid}/poll/vote", headers={"X-Session-Token": ctx["teams"][1]["token"]}, json={"choice": "no"}
    )
    out = client.post(f"/api/proposals/{pid}/poll/close", headers=pin).json()
    assert out["result"]["passed"] is False
    assert out["proposal"]["status"] == "rejected_by_class"
    assert client.get("/api/wall").json() == []


def test_quorum_submits_proposal_and_logs_timeline(client, kit) -> None:  # type: ignore[no-untyped-def]
    ctx = _proposal(client, kit, quorum=2)
    pid, pin = ctx["id"], {"X-Teacher-Pin": ctx["cls"]["pin"]}
    client.post(f"/api/proposals/{pid}/poll/open", headers=pin)
    client.post(
        f"/api/proposals/{pid}/poll/vote", headers={"X-Session-Token": ctx["teams"][0]["token"]}, json={"choice": "yes"}
    )
    client.post(f"/api/proposals/{pid}/poll/close", headers=pin)

    # eigene Klasse darf nicht unterstützen
    own = client.post(f"/api/proposals/{pid}/support", headers={"X-Session-Token": ctx["teams"][1]["token"]})
    assert own.status_code == 403

    a = kit.team(kit.classroom("5a")["code"])
    b = kit.team(kit.classroom("6c")["code"])
    r1 = client.post(f"/api/proposals/{pid}/support", headers={"X-Session-Token": a["token"]})
    assert r1.status_code == 200 and r1.json()["status"] == "open_for_support"
    assert r1.json()["support_count"] == 1
    dup = client.post(f"/api/proposals/{pid}/support", headers={"X-Session-Token": a["token"]})
    assert dup.status_code == 409  # eine Stimme pro Klasse

    r2 = client.post(f"/api/proposals/{pid}/support", headers={"X-Session-Token": b["token"]})
    assert r2.json()["status"] == "submitted"  # Quorum erreicht
    kinds = [e["kind"] for e in r2.json()["events"]]
    assert kinds[:2] == ["created", "level_set"] and kinds.count("supported") == 2 and "submitted" in kinds

    # Antwort der Stelle: Begründung ist Pflicht
    no_reason = client.post(f"/api/proposals/{pid}/answer", headers=pin, json={"status": "declined", "reason": ""})
    assert no_reason.status_code == 422
    ok = client.post(
        f"/api/proposals/{pid}/answer",
        headers=pin,
        json={"status": "accepted", "reason": "Die Stadt prüft den Zebrastreifen."},
    )
    assert ok.json()["status"] == "accepted" and ok.json()["events"][-1]["kind"] == "answered"


def test_wrong_level_gives_hint_from_competence(client, kit, db) -> None:  # type: ignore[no-untyped-def]
    from app.models import Competence

    comp = Competence(
        task="Die Schulferien in unserem Bundesland",
        gov_level="land",
        explanation_kid="Das Bundesland legt die Ferien fest.",
    )
    db.add(comp)
    db.commit()
    cls = kit.classroom()
    client.post(
        f"/api/classrooms/{cls['code']}/settings", headers={"X-Teacher-Pin": cls["pin"]}, json={"level5_open": True}
    )
    h = {"X-Session-Token": kit.team(cls["code"])["token"]}
    pid = client.post(
        "/api/proposals",
        headers=h,
        json={
            "title": "Längere Ferien",
            "problem": "Die Ferien sind kurz.",
            "wish": "Mehr Ferientage.",
            "competence_id": comp.id,
        },
    ).json()["id"]
    first = client.post(f"/api/proposals/{pid}/level", headers=h, json={"level": "kommune"}).json()
    assert first["accepted"] is False and "Bundesland" in first["hint"]
    right = client.post(f"/api/proposals/{pid}/level", headers=h, json={"level": "land"}).json()
    assert right["accepted"] is True and right["proposal"]["responsible_level"] == "land"
