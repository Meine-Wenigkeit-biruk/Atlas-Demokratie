"""Demokratie-Atlas API."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy import text

from app.config import settings
from app.db import engine
from app.routes import admin, classrooms, demo, game, proposals
from app.services import mayor


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    mayor.warm_up()  # Hintergrund-Thread, blockiert den Start nicht
    yield


app = FastAPI(title="Demokratie-Atlas", version="0.1.0", lifespan=lifespan)

app.include_router(classrooms.router)
app.include_router(game.router)
app.include_router(proposals.router)
app.include_router(admin.router)
app.include_router(demo.router)


@app.get("/api/health", tags=["system"])
def health() -> dict[str, str]:
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    return {"status": "ok", "ollama_model": settings.ollama_model}
