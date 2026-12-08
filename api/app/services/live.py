"""Momentaufnahme für den Beamer (SSE) und die Lehrkraft-Ansicht."""

from __future__ import annotations

from typing import Any

from fastapi.encoders import jsonable_encoder
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.models import Classroom, Proposal, School
from app.services import game
from app.services import proposals as props


def classroom_info(db: Session, c: Classroom) -> dict[str, Any]:
    school = db.get(School, c.school_id)
    return {
        "id": c.id,
        "name": c.name,
        "join_code": c.join_code,
        "school": school.name if school else "",
        "unlock_all": c.unlock_all,
        "level5_open": c.level5_open,
    }


def class_proposals(db: Session, classroom_id: int, with_events: bool = False) -> list[dict[str, Any]]:
    rows = db.execute(
        select(Proposal).where(Proposal.classroom_id == classroom_id).order_by(Proposal.id.desc())
    ).scalars()
    return [props.detail(db, p, viewer_classroom_id=classroom_id, with_events=with_events) for p in rows]


def snapshot(code: str) -> dict[str, Any] | None:
    with SessionLocal() as db:
        c = db.scalar(select(Classroom).where(Classroom.join_code == code.strip().upper()))
        if c is None:
            return None
        data = {
            "classroom": classroom_info(db, c),
            "teams": game.leaderboard(db, c.id),
            "recent": game.recent_answers(db, c.id),
            "proposals": class_proposals(db, c.id),
        }
        return jsonable_encoder(data)
