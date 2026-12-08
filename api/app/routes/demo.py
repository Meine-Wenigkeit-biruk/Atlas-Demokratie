"""Demo-Zugang für Vorführungen (nur mit SEED_DEMO=1 und nur aus dem lokalen Netz).

Es gibt bewusst keine echten Konten: Die "Demo-Lehrkraft" ist die Klasse DEMO4B mit PIN 1234,
die "Demo-Schüler" sind zwei Teams mit festen Geräte-Token. Alles wird beim Zurücksetzen neu erzeugt.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.models import DeviceSession, Team
from app.routes.admin import _is_local
from app.seed import DEMO_CODE, DEMO_PIN, DEMO_TEAMS, seed_demo

router = APIRouter(prefix="/api/demo", tags=["demo"])


def _guard(request: Request) -> None:
    if not settings.seed_demo:
        raise HTTPException(404, "Der Demo-Modus ist ausgeschaltet (SEED_DEMO=0)")
    real_ip = request.headers.get("x-real-ip") or (request.client.host if request.client else None)
    if not _is_local(real_ip):
        raise HTTPException(403, "Der Demo-Zugang ist nur im lokalen Netz erreichbar")


def _info(db: Session) -> dict[str, Any]:
    tokens = [t for _, _, t in DEMO_TEAMS]
    rows = db.execute(
        select(DeviceSession.token, Team).join(Team, Team.id == DeviceSession.team_id)
    ).all()
    teams = [
        {
            "token": str(tok),
            "team": {"id": t.id, "nickname": t.nickname, "avatar": t.avatar, "color": t.color, "xp": t.xp},
            "code": DEMO_CODE,
        }
        for tok, t in rows
        if str(tok) in tokens
    ]
    return {"enabled": True, "teacher": {"code": DEMO_CODE, "pin": DEMO_PIN}, "teams": teams}


@router.get("")
def demo_info(request: Request, db: Session = Depends(get_db)) -> dict[str, Any]:
    _guard(request)
    return _info(db)


@router.post("/reset")
def demo_reset(request: Request, db: Session = Depends(get_db)) -> dict[str, Any]:
    """Setzt alle Schul-, Klassen- und Spieldaten auf den Demo-Stand zurück (Inhalte bleiben)."""
    _guard(request)
    db.execute(text("TRUNCATE school RESTART IDENTITY CASCADE"))
    db.commit()
    seed_demo(db)
    return _info(db)
