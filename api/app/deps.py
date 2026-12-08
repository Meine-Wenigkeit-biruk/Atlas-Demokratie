"""Gemeinsame FastAPI-Abhängigkeiten: Geräte-Session und Lehrkraft-PIN."""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from fastapi import Depends, Header, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Classroom, DeviceSession, Team
from app.security import verify_pin


@dataclass(frozen=True)
class Device:
    team: Team
    classroom: Classroom
    token: str


def current_device(
    x_session_token: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> Device:
    if not x_session_token:
        raise HTTPException(401, "Dieses Gerät ist noch keinem Team beigetreten")
    try:
        token = uuid.UUID(x_session_token)
    except ValueError as exc:
        raise HTTPException(401, "Ungültiges Token") from exc
    session = db.get(DeviceSession, token)
    if session is None:
        raise HTTPException(401, "Unbekanntes Gerät - bitte neu beitreten")
    team = db.get(Team, session.team_id)
    classroom = db.get(Classroom, team.classroom_id) if team else None
    if team is None or classroom is None:
        raise HTTPException(401, "Team nicht gefunden")
    return Device(team=team, classroom=classroom, token=str(token))


def optional_device(
    x_session_token: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> Device | None:
    if not x_session_token:
        return None
    try:
        return current_device(x_session_token, db)
    except HTTPException:
        return None


def classroom_by_code(db: Session, code: str) -> Classroom:
    classroom = db.scalar(select(Classroom).where(Classroom.join_code == code.strip().upper()))
    if classroom is None:
        raise HTTPException(404, "Diesen Klassencode gibt es nicht")
    return classroom


def check_teacher(classroom: Classroom, pin: str | None) -> Classroom:
    if not pin or not verify_pin(pin, classroom.teacher_pin_hash):
        raise HTTPException(403, "Falsche Lehrkraft-PIN")
    return classroom
