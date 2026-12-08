"""Level 1-4: Karte, Fragen, Antworten."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import Device, current_device
from app.schemas import AnswerIn
from app.services import game, live

router = APIRouter(prefix="/api", tags=["spiel"])


@router.get("/me")
def me(device: Device = Depends(current_device), db: Session = Depends(get_db)) -> dict[str, Any]:
    t = device.team
    return {
        "team": {"id": t.id, "nickname": t.nickname, "avatar": t.avatar, "color": t.color, "xp": t.xp},
        "classroom": live.classroom_info(db, device.classroom),
        "progress": game.progress_for(db, t, device.classroom),
    }


def _check_level(db: Session, device: Device, level: int) -> None:
    if level not in (1, 2, 3, 4):
        raise HTTPException(400, "Level 1 bis 4 haben Fragen. Level 5 ist der Antrag.")
    open_levels = game.unlocked_levels(game.level_stats(db, device.team.id), device.classroom)
    if level not in open_levels:
        raise HTTPException(403, "Dieses Level ist noch nicht freigeschaltet")


@router.get("/levels/{level}/map")
def level_map(level: int, device: Device = Depends(current_device), db: Session = Depends(get_db)) -> dict[str, Any]:
    _check_level(db, device, level)
    regions = game.level_regions(db, level)
    return {
        "level": level,
        "tiles": [
            {
                "id": r.id,
                "code": r.code,
                "name": r.name,
                "kind": r.kind,
                "x": r.tile_x,
                "y": r.tile_y,
                "emoji": r.emoji,
                "capital": r.capital,
            }
            for r in regions
        ],
        "solved": game.solved_region_ids(db, device.team.id, level),
    }


@router.get("/levels/{level}/question")
def level_question(
    level: int, device: Device = Depends(current_device), db: Session = Depends(get_db)
) -> dict[str, Any]:
    _check_level(db, device, level)
    q = game.next_question(db, device.team.id, level)
    if q is None:
        return {"question": None}
    return {"question": game.public_question(db, q)}


@router.post("/answers")
def answer(body: AnswerIn, device: Device = Depends(current_device), db: Session = Depends(get_db)) -> dict[str, Any]:
    return game.submit_answer(db, device.team, device.classroom, body.question_id, body.given, body.response_ms)
