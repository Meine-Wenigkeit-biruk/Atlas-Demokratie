"""Level 5: Anträge, geheime Abstimmung, Antragswand, Bürgermeister:in."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import Device, check_teacher, current_device, optional_device
from app.models import Classroom, Competence, Proposal
from app.schemas import AnswerProposal, LevelChoice, MayorChatIn, ProposalCreate, VoteIn
from app.services import game, mayor
from app.services import proposals as props
from app.services.text import clean_child_text, scrub_contact_data

router = APIRouter(prefix="/api", tags=["antraege"])


def _get(db: Session, proposal_id: int) -> Proposal:
    p = db.get(Proposal, proposal_id)
    if p is None:
        raise HTTPException(404, "Antrag nicht gefunden")
    return p


def _teacher(db: Session, p: Proposal, pin: str | None) -> None:
    classroom = db.get(Classroom, p.classroom_id)
    assert classroom is not None
    check_teacher(classroom, pin)


def _own(device: Device, p: Proposal) -> None:
    if device.classroom.id != p.classroom_id:
        raise HTTPException(403, "Das ist nicht der Antrag eurer Klasse")


@router.get("/proposal-ideas")
def proposal_ideas(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    return props.ideas(db)


@router.post("/proposals", status_code=201)
def create(
    body: ProposalCreate, device: Device = Depends(current_device), db: Session = Depends(get_db)
) -> dict[str, Any]:
    if not device.classroom.level5_open:
        raise HTTPException(403, "Level 5 ist noch nicht von der Lehrkraft freigegeben")
    p = props.create_proposal(
        db,
        device.classroom.id,
        clean_child_text(body.title, max_chars=100, field="Titel"),
        clean_child_text(body.problem, field="Problem"),
        clean_child_text(body.wish, field="Wunsch"),
        body.competence_id,
        body.quorum,
    )
    game.award(db, device.team.id, "proposer")
    db.commit()
    return props.detail(db, p, device.token, device.classroom.id)


@router.get("/proposals/{proposal_id}")
def get_proposal(
    proposal_id: int, device: Device | None = Depends(optional_device), db: Session = Depends(get_db)
) -> dict[str, Any]:
    p = _get(db, proposal_id)
    return props.detail(db, p, device.token if device else None, device.classroom.id if device else None)


@router.get("/my-proposals")
def my_proposals(device: Device = Depends(current_device), db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    rows = db.execute(
        select(Proposal).where(Proposal.classroom_id == device.classroom.id).order_by(Proposal.id.desc())
    ).scalars()
    return [props.detail(db, p, device.token, device.classroom.id, with_events=False) for p in rows]


@router.post("/proposals/{proposal_id}/level")
def choose_level(
    proposal_id: int, body: LevelChoice, device: Device = Depends(current_device), db: Session = Depends(get_db)
) -> dict[str, Any]:
    p = _get(db, proposal_id)
    _own(device, p)
    res = props.set_level(db, p, body.level, body.body, body.confirm)
    return {
        "accepted": res["accepted"],
        "hint": res["hint"],
        "hint_icon": res["hint_icon"],
        "proposal": props.detail(db, p, device.token, device.classroom.id),
    }


@router.post("/proposals/{proposal_id}/poll/open")
def poll_open(
    proposal_id: int, x_teacher_pin: str | None = Header(default=None), db: Session = Depends(get_db)
) -> dict[str, Any]:
    p = _get(db, proposal_id)
    _teacher(db, p, x_teacher_pin)
    props.open_poll(db, p)
    return props.detail(db, p)


@router.post("/proposals/{proposal_id}/poll/vote")
def poll_vote(
    proposal_id: int, body: VoteIn, device: Device = Depends(current_device), db: Session = Depends(get_db)
) -> dict[str, Any]:
    p = _get(db, proposal_id)
    props.cast_vote(db, p, device.team, device.token, body.choice)
    # Antwort enthält absichtlich weder Wahl noch Zwischenstand
    return {"ok": True}


@router.post("/proposals/{proposal_id}/poll/close")
def poll_close(
    proposal_id: int, x_teacher_pin: str | None = Header(default=None), db: Session = Depends(get_db)
) -> dict[str, Any]:
    p = _get(db, proposal_id)
    _teacher(db, p, x_teacher_pin)
    result = props.close_poll(db, p)
    return {"result": result, "proposal": props.detail(db, p)}


@router.get("/wall")
def wall(device: Device | None = Depends(optional_device), db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    return props.wall(db, device.classroom.id if device else None)


@router.post("/proposals/{proposal_id}/support")
def support(
    proposal_id: int, device: Device = Depends(current_device), db: Session = Depends(get_db)
) -> dict[str, Any]:
    p = _get(db, proposal_id)
    props.support(db, p, device.classroom)
    game.award(db, device.team.id, "supporter")
    db.commit()
    return props.detail(db, p, device.token, device.classroom.id)


@router.post("/proposals/{proposal_id}/answer")
def teacher_answer(
    proposal_id: int,
    body: AnswerProposal,
    x_teacher_pin: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    p = _get(db, proposal_id)
    _teacher(db, p, x_teacher_pin)
    props.teacher_answer(db, p, body.status, body.reason)
    return props.detail(db, p)


@router.post("/proposals/{proposal_id}/mayor-chat")
def mayor_chat(
    proposal_id: int, body: MayorChatIn, device: Device = Depends(current_device), db: Session = Depends(get_db)
) -> dict[str, Any]:
    p = _get(db, proposal_id)
    _own(device, p)
    history: list[dict[str, str]] = []
    for m in body.messages[-mayor.HISTORY_LIMIT :]:
        if m.role == "user":  # Kindertext: kürzen + Beleidigungsfilter
            history.append({"role": "user", "content": clean_child_text(m.content, field="Nachricht")})
        else:
            history.append({"role": "assistant", "content": m.content[:600]})
    if history[-1]["role"] != "user":
        raise HTTPException(422, "Die letzte Nachricht muss von der Klasse sein")

    comp = db.get(Competence, p.competence_id) if p.competence_id else None
    if comp is None:
        comp = props.guess_competence(db, f"{p.title} {p.problem} {p.wish}")
    facts = [
        f"Antrag der Klasse – Titel: {scrub_contact_data(p.title)}. Problem: {scrub_contact_data(p.problem)}. "
        f"Wunsch: {scrub_contact_data(p.wish)}."
    ]
    if p.responsible_level:
        facts.append(f"Die Klasse hält diese Stelle für zuständig: {props.LEVEL_LABEL[p.responsible_level]}.")
    if comp:
        facts.append(
            f"Geprüfte Tatsache aus der Datenbank: Für „{comp.task}“ ist zuständig: "
            f"{props.LEVEL_LABEL[comp.gov_level]}. {comp.explanation_kid}"
        )
    wrong_address = bool(comp and p.responsible_level and comp.gov_level != p.responsible_level)
    if wrong_address and comp:
        facts.append(
            "Die Klasse hat vermutlich die falsche Stelle gewählt. Sage freundlich, wer richtig zuständig ist."
        )
    effective = comp.gov_level if comp else p.responsible_level

    text, source = mayor.answer("\n".join(facts), history, effective)
    # Protokoll ohne Kindertext: nur Art und Länge
    props.add_event(db, p.id, "mayor_chat", f"KI-Gespräch ({source}): Antwort mit {len(text)} Zeichen")
    game.award(db, device.team.id, "mayor_talk")
    db.commit()
    redirect = None
    if wrong_address and comp:
        redirect = {
            "level": comp.gov_level,
            "label": props.LEVEL_LABEL[comp.gov_level],
            "explanation": comp.explanation_kid,
        }
    return {"reply": text, "source": source, "redirect": redirect}
