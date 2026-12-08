"""Klassen, Teams, Lehrkraft-Ansicht und der SSE-Strom für den Beamer."""

from __future__ import annotations

import asyncio
import json
from collections.abc import AsyncIterator
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import StreamingResponse
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import check_teacher, classroom_by_code
from app.models import Classroom, DeviceSession, School, Team
from app.schemas import ClassroomCreate, ClassroomSettings, TeacherLogin, TeamCreate
from app.security import hash_pin, new_join_code, new_pin
from app.services import game, live
from app.services.avatars import build_nickname, catalog

router = APIRouter(prefix="/api", tags=["klassen"])


@router.get("/avatars")
def avatars() -> dict[str, list[dict[str, str]]]:
    return catalog()


@router.post("/classrooms", status_code=201)
def create_classroom(body: ClassroomCreate, db: Session = Depends(get_db)) -> dict[str, Any]:
    school = db.scalar(select(School).where(School.name == body.school_name.strip()))
    if school is None:
        school = School(name=body.school_name.strip())
        db.add(school)
        db.flush()
    pin = body.pin or new_pin()
    for _ in range(20):
        code = new_join_code()
        if db.scalar(select(Classroom.id).where(Classroom.join_code == code)) is None:
            break
    else:  # pragma: no cover - praktisch unmöglich
        raise HTTPException(500, "Kein freier Klassencode gefunden")
    classroom = Classroom(school_id=school.id, name=body.name.strip(), join_code=code, teacher_pin_hash=hash_pin(pin))
    db.add(classroom)
    db.commit()
    return {"join_code": code, "teacher_pin": pin, "classroom": live.classroom_info(db, classroom)}


@router.get("/classrooms/{code}")
def classroom_public(code: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    c = classroom_by_code(db, code)
    teams = db.execute(select(Team.avatar, Team.color).where(Team.classroom_id == c.id)).all()
    return {**live.classroom_info(db, c), "taken": [{"avatar": a, "color": col} for a, col in teams]}


@router.post("/classrooms/{code}/teams", status_code=201)
def join_class(code: str, body: TeamCreate, db: Session = Depends(get_db)) -> dict[str, Any]:
    c = classroom_by_code(db, code)
    try:
        nickname, avatar, color = build_nickname(body.animal, body.color)
    except StopIteration as exc:
        raise HTTPException(422, "Unbekanntes Tier oder unbekannte Farbe") from exc
    team = Team(classroom_id=c.id, nickname=nickname, avatar=avatar, color=color)
    db.add(team)
    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            409, f"{nickname} gibt es in dieser Klasse schon. Nimm ein anderes Tier oder eine andere Farbe."
        ) from exc
    session = DeviceSession(team_id=team.id)
    db.add(session)
    db.commit()
    return {
        "token": str(session.token),
        "team": {"id": team.id, "nickname": nickname, "avatar": avatar, "color": color, "xp": 0},
        "classroom": live.classroom_info(db, c),
    }


@router.get("/classrooms/{code}/leaderboard")
def leaderboard(code: str, db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    return game.leaderboard(db, classroom_by_code(db, code).id)


# --- Lehrkraft ------------------------------------------------------------------------------


@router.post("/teacher/login")
def teacher_login(body: TeacherLogin, db: Session = Depends(get_db)) -> dict[str, Any]:
    c = check_teacher(classroom_by_code(db, body.code), body.pin)
    return {"ok": True, "classroom": live.classroom_info(db, c)}


@router.get("/classrooms/{code}/teacher")
def teacher_overview(
    code: str, x_teacher_pin: str | None = Header(default=None), db: Session = Depends(get_db)
) -> dict[str, Any]:
    c = check_teacher(classroom_by_code(db, code), x_teacher_pin)
    teams = []
    for t in db.execute(select(Team).where(Team.classroom_id == c.id).order_by(Team.xp.desc())).scalars():
        stats = game.level_stats(db, t.id)
        teams.append(
            {
                "id": t.id,
                "nickname": t.nickname,
                "avatar": t.avatar,
                "color": t.color,
                "xp": t.xp,
                "levels": {str(k): {"answered": a, "correct": r} for k, (a, r) in stats.items()},
            }
        )
    n_devices = (
        db.scalar(
            select(func.count(DeviceSession.token))
            .join(Team, Team.id == DeviceSession.team_id)
            .where(Team.classroom_id == c.id)
        )
        or 0
    )
    return {
        "classroom": live.classroom_info(db, c),
        "teams": teams,
        "devices": n_devices,
        "proposals": live.class_proposals(db, c.id, with_events=True),
    }


@router.post("/classrooms/{code}/settings")
def teacher_settings(
    code: str, body: ClassroomSettings, x_teacher_pin: str | None = Header(default=None), db: Session = Depends(get_db)
) -> dict[str, Any]:
    c = check_teacher(classroom_by_code(db, code), x_teacher_pin)
    if body.unlock_all is not None:
        c.unlock_all = body.unlock_all
    if body.level5_open is not None:
        c.level5_open = body.level5_open
    db.commit()
    return live.classroom_info(db, c)


# --- SSE für den Beamer -----------------------------------------------------------------------


@router.get("/classrooms/{code}/stream")
async def stream(code: str, request: Request) -> StreamingResponse:
    first = await run_in_threadpool(live.snapshot, code)
    if first is None:
        raise HTTPException(404, "Diesen Klassencode gibt es nicht")

    async def events() -> AsyncIterator[str]:
        last = ""
        beat = 0
        data: dict[str, Any] | None = first
        while True:
            if await request.is_disconnected():
                return
            if data is not None:
                payload = json.dumps(data, ensure_ascii=False, sort_keys=True)
                if payload != last:
                    last = payload
                    yield f"event: snapshot\ndata: {payload}\n\n"
                elif beat % 10 == 0:
                    yield ": keep-alive\n\n"
            beat += 1
            await asyncio.sleep(1)
            data = await run_in_threadpool(live.snapshot, code)

    return StreamingResponse(
        events(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}
    )
