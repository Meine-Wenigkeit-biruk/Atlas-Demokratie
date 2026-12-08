"""Level 5: Antrag, geheime Abstimmung, Antragswand, Quorum, Antwort der Stelle."""

from __future__ import annotations

import re
from datetime import UTC, datetime
from typing import Any

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import (
    Ballot,
    Classroom,
    Competence,
    Poll,
    Proposal,
    ProposalEvent,
    ProposalSupport,
    Team,
)
from app.security import voter_hash

LEVEL_LABEL = {
    "eu": "Europäische Union",
    "bund": "Bund",
    "land": "Bundesland",
    "kommune": "Stadt / Gemeinde",
    "schule": "Schule",
}
DEFAULT_BODY = {
    "schule": "Schulleitung",
    "kommune": "Stadtverwaltung",
    "land": "Kultusministerium",
    "bund": "Bundesregierung",
}

# Vorschlagskarten für Schritt 1 (Aufgaben ohne Tippen für Jüngere). "task" verweist auf competence.task.
IDEAS: list[dict[str, str]] = [
    {
        "icon": "🚸",
        "title": "Zebrastreifen vor der Schule",
        "problem": "Viele Kinder müssen die Straße vor der Schule überqueren. Die Autos fahren schnell.",
        "wish": "Wir wünschen uns einen Zebrastreifen.",
        "task": "Ein Zebrastreifen in einer Straße der Stadt",
    },
    {
        "icon": "🚲",
        "title": "Mehr Fahrradständer",
        "problem": "Morgens sind die Fahrradständer voll und Räder liegen im Weg.",
        "wish": "Wir wünschen uns mehr Fahrradständer.",
        "task": "Neue Fahrradwege in der Stadt",
    },
    {
        "icon": "🛋️",
        "title": "Ein Pausenraum",
        "problem": "Wenn es regnet, müssen wir in der Pause im Flur stehen.",
        "wish": "Wir wünschen uns einen Raum für Pausen bei schlechtem Wetter.",
        "task": "Das Schulgebäude reparieren oder umbauen",
    },
    {
        "icon": "🛝",
        "title": "Neue Spielgeräte",
        "problem": "Der Spielplatz in unserer Nähe ist kaputt und langweilig.",
        "wish": "Wir wünschen uns neue Spielgeräte.",
        "task": "Einen Spielplatz bauen oder erneuern",
    },
    {
        "icon": "🚌",
        "title": "Bushaltestelle am Schulweg",
        "problem": "Der Weg zur Bushaltestelle ist weit und dunkel.",
        "wish": "Wir wünschen uns eine Haltestelle näher an der Schule.",
        "task": "Eine neue Bushaltestelle in der Stadt",
    },
    {
        "icon": "🏖️",
        "title": "Längere Sommerferien",
        "problem": "Wir finden, die Sommerferien sind zu kurz.",
        "wish": "Wir wünschen uns mehr Ferientage.",
        "task": "Die Schulferien in unserem Bundesland",
    },
    {
        "icon": "⚽",
        "title": "Neue Pausenregel",
        "problem": "In der Pause gibt es Streit, wer den Fußballplatz benutzen darf.",
        "wish": "Wir wünschen uns einen Plan, wer wann spielen darf.",
        "task": "Die Pausenregeln auf dem Schulhof",
    },
    {
        "icon": "🎪",
        "title": "Ein Schulfest",
        "problem": "Wir haben schon lange kein Fest mehr gefeiert.",
        "wish": "Wir wünschen uns ein Schulfest mit allen Klassen.",
        "task": "Ein Schulfest planen",
    },
]

_STOP = {
    "eine",
    "einen",
    "einer",
    "einem",
    "neue",
    "neuen",
    "unserem",
    "unserer",
    "unsere",
    "unser",
    "dass",
    "oder",
    "und",
    "der",
    "die",
    "das",
    "den",
    "dem",
    "des",
    "wir",
    "mehr",
    "auf",
    "vor",
    "für",
    "mit",
    "von",
    "zum",
    "zur",
    "wie",
    "was",
    "wird",
    "wer",
}


def _stems(text: str) -> set[str]:
    words = re.findall(r"[a-zäöüß]{5,}", text.lower())
    return {w[:6] for w in words if w not in _STOP}


def guess_competence(db: Session, text: str) -> Competence | None:
    """Findet die passendste Zuständigkeit aus der Tabelle competence (nie durch die KI)."""
    wanted = _stems(text)
    if not wanted:
        return None
    best: tuple[int, Competence] | None = None
    tie = False
    for comp in db.execute(select(Competence)).scalars():
        hits = len(wanted & _stems(comp.task))
        if hits == 0:
            continue
        if best is None or hits > best[0]:
            best, tie = (hits, comp), False
        elif hits == best[0] and comp.gov_level != best[1].gov_level:
            tie = True
    return None if best is None or tie else best[1]


def ideas(db: Session) -> list[dict[str, Any]]:
    tasks = {c.task: c for c in db.execute(select(Competence)).scalars()}
    out = []
    for idea in IDEAS:
        comp = tasks.get(idea["task"])
        out.append({k: v for k, v in idea.items() if k != "task"} | {"competence_id": comp.id if comp else None})
    return out


# --- Zeitleiste -------------------------------------------------------------------------------


def add_event(db: Session, proposal_id: int, kind: str, note: str | None = None) -> None:
    db.add(ProposalEvent(proposal_id=proposal_id, kind=kind, note=note))


def _now() -> datetime:
    return datetime.now(UTC)


# --- Darstellung ------------------------------------------------------------------------------


def latest_poll(db: Session, proposal_id: int) -> Poll | None:
    return db.scalar(select(Poll).where(Poll.proposal_id == proposal_id).order_by(Poll.id.desc()).limit(1))


def tally(db: Session, poll_id: int) -> dict[str, int]:
    rows = db.execute(
        select(Ballot.choice, func.count(Ballot.id)).where(Ballot.poll_id == poll_id).group_by(Ballot.choice)
    ).all()
    counts = {"yes": 0, "no": 0, "abstain": 0} | {c: int(n) for c, n in rows}
    return counts


def support_count(db: Session, proposal_id: int) -> int:
    return (
        db.scalar(select(func.count()).select_from(ProposalSupport).where(ProposalSupport.proposal_id == proposal_id))
        or 0
    )


def detail(
    db: Session, p: Proposal, token: str | None = None, viewer_classroom_id: int | None = None, with_events: bool = True
) -> dict[str, Any]:
    classroom = db.get(Classroom, p.classroom_id)
    poll = latest_poll(db, p.id)
    poll_info: dict[str, Any] | None = None
    result: dict[str, int | bool] | None = None
    my_vote_cast = False
    if poll is not None:
        votes_cast = db.scalar(select(func.count(Ballot.id)).where(Ballot.poll_id == poll.id)) or 0
        eligible = db.scalar(select(func.count(Team.id)).where(Team.classroom_id == p.classroom_id)) or 0
        poll_info = {"id": poll.id, "status": poll.status, "votes_cast": votes_cast, "eligible": eligible}
        if poll.status == "closed":  # Ergebnis erst nach dem Schließen sichtbar
            counts = tally(db, poll.id)
            result = {**counts, "passed": counts["yes"] > counts["no"]}
        if token:
            my_vote_cast = (
                db.scalar(
                    select(func.count(Ballot.id)).where(
                        Ballot.poll_id == poll.id, Ballot.voter_hash == voter_hash(poll.id, token)
                    )
                )
                == 1
            )
    supports = support_count(db, p.id)
    competence = db.get(Competence, p.competence_id) if p.competence_id else None
    out: dict[str, Any] = {
        "id": p.id,
        "title": p.title,
        "problem": p.problem,
        "wish": p.wish,
        "status": p.status,
        "classroom_id": p.classroom_id,
        "classroom_name": classroom.name if classroom else "?",
        "responsible_level": p.responsible_level,
        "responsible_body": p.responsible_body,
        "competence_id": p.competence_id,
        "competence_icon": competence.icon if competence else None,
        "quorum": p.quorum,
        "support_count": supports,
        "decision_reason": p.decision_reason,
        "created_at": p.created_at,
        "submitted_at": p.submitted_at,
        "decided_at": p.decided_at,
        "poll": poll_info,
        "result": result,
        "my_vote_cast": my_vote_cast,
        "supported_by_my_class": bool(viewer_classroom_id and db.get(ProposalSupport, (p.id, viewer_classroom_id))),
        "is_own_class": viewer_classroom_id == p.classroom_id if viewer_classroom_id else False,
    }
    if with_events:
        evs = db.execute(
            select(ProposalEvent).where(ProposalEvent.proposal_id == p.id).order_by(ProposalEvent.id)
        ).scalars()
        out["events"] = [{"id": e.id, "kind": e.kind, "note": e.note, "created_at": e.created_at} for e in evs]
    return out


# --- Aktionen ---------------------------------------------------------------------------------


def create_proposal(
    db: Session, classroom_id: int, title: str, problem: str, wish: str, competence_id: int | None, quorum: int
) -> Proposal:
    if competence_id is not None and db.get(Competence, competence_id) is None:
        competence_id = None
    p = Proposal(
        classroom_id=classroom_id,
        title=title,
        problem=problem,
        wish=wish,
        competence_id=competence_id,
        quorum=quorum,
        status="draft",
    )
    db.add(p)
    db.flush()
    add_event(db, p.id, "created", "Antrag geschrieben")
    db.commit()
    return p


def set_level(db: Session, p: Proposal, level: str, body: str | None, confirm: bool) -> dict[str, Any]:
    if p.status not in ("draft", "rejected_by_class"):
        raise HTTPException(409, "Die Zuständigkeit kann jetzt nicht mehr geändert werden")
    comp = db.get(Competence, p.competence_id) if p.competence_id else None
    if comp is None:
        comp = guess_competence(db, f"{p.title} {p.problem} {p.wish}")
    expected = comp.gov_level if comp else None
    if expected and expected != level and not confirm:
        return {
            "accepted": False,
            "hint": f"Überlegt noch einmal! {comp.explanation_kid}" if comp else "Hmm, ist das wirklich richtig?",
            "hint_icon": comp.icon if comp else None,
            "proposal": None,
        }
    p.responsible_level = level
    p.responsible_body = (body or DEFAULT_BODY.get(level, "")).strip() or DEFAULT_BODY.get(level)
    p.competence_id = comp.id if comp else p.competence_id
    add_event(db, p.id, "level_set", f"Zuständig: {p.responsible_body}")
    db.commit()
    return {"accepted": True, "hint": None, "hint_icon": None, "proposal": p}


def open_poll(db: Session, p: Proposal) -> Poll:
    if p.status not in ("draft", "rejected_by_class"):
        raise HTTPException(409, "Für diesen Antrag kann keine Abstimmung geöffnet werden")
    if not p.responsible_level:
        raise HTTPException(409, "Zuerst muss die Zuständigkeit geklärt werden")
    poll = Poll(proposal_id=p.id, status="open")
    db.add(poll)
    p.status = "voting"
    db.flush()
    add_event(db, p.id, "poll_opened", "Geheime Abstimmung geöffnet")
    db.commit()
    return poll


def cast_vote(db: Session, p: Proposal, device_team: Team, token: str, choice: str) -> None:
    if device_team.classroom_id != p.classroom_id:
        raise HTTPException(403, "Nur die Klasse des Antrags darf abstimmen")
    poll = latest_poll(db, p.id)
    if poll is None or poll.status != "open":
        raise HTTPException(409, "Gerade läuft keine Abstimmung")
    # Absichtlich kein team_id: nur der HMAC-Hash verhindert doppeltes Abstimmen.
    db.add(Ballot(poll_id=poll.id, voter_hash=voter_hash(poll.id, token), choice=choice))
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "Dieses Gerät hat schon abgestimmt") from exc


def close_poll(db: Session, p: Proposal) -> dict[str, int | bool]:
    poll = latest_poll(db, p.id)
    if poll is None or poll.status != "open":
        raise HTTPException(409, "Es gibt keine offene Abstimmung")
    counts = tally(db, poll.id)
    passed = counts["yes"] > counts["no"]
    poll.status = "closed"
    poll.closed_at = _now()
    p.status = "open_for_support" if passed else "rejected_by_class"
    add_event(
        db, p.id, "poll_closed", f"Ergebnis: {counts['yes']} Ja, {counts['no']} Nein, {counts['abstain']} Enthaltungen"
    )
    if passed:
        add_event(db, p.id, "wall", "Antrag hängt jetzt an der Antragswand")
    db.commit()
    return {**counts, "passed": passed}


def support(db: Session, p: Proposal, classroom: Classroom) -> Proposal:
    # Zeile sperren, damit gleichzeitige Unterstützungen das Quorum korrekt zählen
    locked = db.scalar(select(Proposal).where(Proposal.id == p.id).with_for_update())
    assert locked is not None
    if locked.status != "open_for_support":
        raise HTTPException(409, "Dieser Antrag nimmt gerade keine Unterstützung an")
    if classroom.id == locked.classroom_id:
        raise HTTPException(403, "Die eigene Klasse kann den Antrag nicht unterstützen")
    db.add(ProposalSupport(proposal_id=locked.id, classroom_id=classroom.id))
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "Eure Klasse hat diesen Antrag schon unterstützt") from exc
    add_event(db, locked.id, "supported", f"Klasse {classroom.name} unterstützt den Antrag")
    if support_count(db, locked.id) >= locked.quorum:
        locked.status = "submitted"
        locked.submitted_at = _now()
        add_event(db, locked.id, "submitted", "Quorum erreicht - Antrag eingereicht")
    db.commit()
    return locked


def teacher_answer(db: Session, p: Proposal, status: str, reason: str) -> Proposal:
    if p.status not in ("submitted", "in_review"):
        raise HTTPException(409, "Der Antrag ist noch nicht eingereicht")
    reason = reason.strip()
    if status in ("accepted", "declined") and len(reason) < 3:
        raise HTTPException(422, "Eine Begründung ist Pflicht - auch bei einer Ablehnung.")
    p.status = status
    p.decision_reason = reason or p.decision_reason
    if status in ("accepted", "declined"):
        p.decided_at = _now()
    label = {"accepted": "Angenommen", "declined": "Abgelehnt", "in_review": "In Prüfung"}[status]
    add_event(db, p.id, "answered", f"{label}: {reason}" if reason else label)
    db.commit()
    return p


WALL_STATUSES = ("open_for_support", "submitted", "in_review", "accepted", "declined")


def wall(db: Session, viewer_classroom_id: int | None) -> list[dict[str, Any]]:
    rows = db.execute(
        select(Proposal).where(Proposal.status.in_(WALL_STATUSES)).order_by(Proposal.created_at.desc())
    ).scalars()
    return [detail(db, p, viewer_classroom_id=viewer_classroom_id, with_events=False) for p in rows]
