"""Admin-Ansicht der Tabellen - nur aus dem lokalen Netz. Beweis: alle Daten liegen in Postgres."""

from __future__ import annotations

import ipaddress
from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session

from app.db import get_db

router = APIRouter(prefix="/api/admin", tags=["admin"])

MASKED = {"teacher_pin_hash"}
PARTIAL = {"token"}  # Geräte-Token nur gekürzt zeigen
ROW_LIMIT = 100


def _is_local(host: str | None) -> bool:
    if not host:
        return False
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        return host in ("localhost", "testclient")
    return ip.is_private or ip.is_loopback or ip.is_link_local


def _cell(column: str, value: Any) -> Any:
    if column in MASKED:
        return "••••"
    if column in PARTIAL and value is not None:
        return str(value)[:8] + "…"
    return _jsonable(value)


def _jsonable(value: Any) -> Any:
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, (UUID, Decimal)):
        return str(value)
    return value


@router.get("/db")
def admin_db(request: Request, db: Session = Depends(get_db)) -> dict[str, Any]:
    real_ip = request.headers.get("x-real-ip") or (request.client.host if request.client else None)
    if not _is_local(real_ip):
        raise HTTPException(403, "Die Admin-Ansicht ist nur im lokalen Netz erreichbar")
    insp = inspect(db.get_bind())
    tables = []
    for name in sorted(insp.get_table_names()):
        if name == "schema_migrations":
            continue
        cols = [c["name"] for c in insp.get_columns(name)]
        count = db.scalar(text(f'SELECT count(*) FROM "{name}"')) or 0
        order = "1 DESC" if name in {"answer_log", "ballot", "proposal_event"} else "1"
        rows = db.execute(text(f'SELECT * FROM "{name}" ORDER BY {order} LIMIT {ROW_LIMIT}')).mappings().all()
        tables.append(
            {
                "name": name,
                "count": count,
                "columns": cols,
                "rows": [[_cell(c, r[c]) for c in cols] for r in rows],
            }
        )
    version = db.scalar(text("SELECT version()"))
    return {"database": db.get_bind().url.database, "server": version, "tables": tables}
