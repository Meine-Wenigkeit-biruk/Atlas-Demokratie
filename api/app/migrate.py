"""Minimaler SQL-Migrationsrunner: führt migrations/*.sql der Reihe nach einmalig aus."""

from __future__ import annotations

import sys
import time
from pathlib import Path

from sqlalchemy import Engine, text
from sqlalchemy.exc import OperationalError

from app.config import settings
from app.db import engine as default_engine

LOCK_ID = 727_001


def run_migrations(engine: Engine, directory: str | None = None) -> list[str]:
    """Wendet neue Migrationsdateien an und gibt deren Namen zurück."""
    folder = Path(directory or settings.migrations_dir)
    applied_now: list[str] = []
    with engine.begin() as conn:
        conn.execute(text("SELECT pg_advisory_xact_lock(:id)"), {"id": LOCK_ID})
        conn.execute(
            text(
                "CREATE TABLE IF NOT EXISTS schema_migrations "
                "(name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())"
            )
        )
        done = {row[0] for row in conn.execute(text("SELECT name FROM schema_migrations"))}
        for path in sorted(folder.glob("*.sql")):
            if path.name in done:
                continue
            conn.exec_driver_sql(path.read_text(encoding="utf-8"))
            conn.execute(text("INSERT INTO schema_migrations (name) VALUES (:n)"), {"n": path.name})
            applied_now.append(path.name)
    return applied_now


def main() -> None:
    for attempt in range(30):
        try:
            applied = run_migrations(default_engine)
            print(f"[migrate] angewendet: {applied or 'nichts Neues'}", flush=True)
            return
        except OperationalError as exc:  # DB noch nicht bereit
            print(f"[migrate] Datenbank noch nicht bereit ({attempt + 1}/30): {exc.orig}", flush=True)
            time.sleep(2)
    sys.exit("[migrate] Datenbank nicht erreichbar")


if __name__ == "__main__":
    main()
