"""Konfiguration aus Umgebungsvariablen (alles lokal, keine Cloud)."""

from __future__ import annotations

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    database_url: str
    ballot_secret: str
    ollama_url: str
    ollama_model: str
    ollama_timeout_s: float
    seed_dir: str
    migrations_dir: str
    seed_demo: bool
    demo_reset_on_start: bool


def load_settings() -> Settings:
    return Settings(
        database_url=os.getenv("DATABASE_URL", "postgresql+psycopg://atlas:atlas@localhost:5432/atlas"),
        ballot_secret=os.getenv("BALLOT_SECRET", "dev-only-secret"),
        ollama_url=os.getenv("OLLAMA_URL", "http://ollama:11434"),
        ollama_model=os.getenv("OLLAMA_MODEL", "qwen2.5:3b"),
        ollama_timeout_s=float(os.getenv("OLLAMA_TIMEOUT_S", "20")),
        seed_dir=os.getenv("SEED_DIR", "/srv/seed"),
        migrations_dir=os.getenv("MIGRATIONS_DIR", "/srv/migrations"),
        seed_demo=os.getenv("SEED_DEMO", "1") == "1",
        demo_reset_on_start=os.getenv("DEMO_RESET_ON_START", "1") == "1",
    )


settings = load_settings()
