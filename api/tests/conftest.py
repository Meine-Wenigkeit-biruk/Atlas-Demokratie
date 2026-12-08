"""Testumgebung: eigene Postgres-Datenbank "atlas_test" auf dem db-Container."""

from __future__ import annotations

import os
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session, sessionmaker

from app.config import settings
from app.db import get_db
from app.main import app
from app.migrate import run_migrations
from app.seed import seed_badges


@pytest.fixture(scope="session")
def test_engine():  # type: ignore[no-untyped-def]
    base = make_url(os.getenv("TEST_DATABASE_URL", settings.database_url))
    admin = create_engine(base.set(database="postgres"), isolation_level="AUTOCOMMIT")
    with admin.connect() as conn:
        conn.execute(text("DROP DATABASE IF EXISTS atlas_test WITH (FORCE)"))
        conn.execute(text("CREATE DATABASE atlas_test"))
    engine = create_engine(base.set(database="atlas_test"))
    run_migrations(engine)
    yield engine
    engine.dispose()
    with admin.connect() as conn:
        conn.execute(text("DROP DATABASE IF EXISTS atlas_test WITH (FORCE)"))
    admin.dispose()


@pytest.fixture()
def db(test_engine) -> Iterator[Session]:  # type: ignore[no-untyped-def]
    maker = sessionmaker(bind=test_engine, expire_on_commit=False)
    with maker() as session:
        yield session
    with test_engine.begin() as conn:  # sauberer Zustand pro Test
        conn.execute(
            text(
                "TRUNCATE school, classroom, team, device_session, question, answer_log, proposal, "
                "poll, ballot, proposal_support, proposal_event, badge, team_badge, competence, region "
                "RESTART IDENTITY CASCADE"
            )
        )


@pytest.fixture()
def client(test_engine, db: Session) -> Iterator[TestClient]:  # type: ignore[no-untyped-def]
    maker = sessionmaker(bind=test_engine, expire_on_commit=False)

    def override() -> Iterator[Session]:
        with maker() as session:
            yield session

    app.dependency_overrides[get_db] = override
    seed_badges(db)
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


class ClassKit:
    """Hilfsfunktionen für Tests: Klasse, Teams, Lehrkraft-Header."""

    def __init__(self, client: TestClient) -> None:
        self.client = client

    def classroom(self, name: str = "4b", pin: str = "1234") -> dict[str, str]:
        r = self.client.post("/api/classrooms", json={"name": name, "pin": pin})
        assert r.status_code == 201, r.text
        return {"code": r.json()["join_code"], "pin": pin}

    def team(self, code: str, animal: str = "fuchs", color: str = "rot") -> dict[str, str]:
        r = self.client.post(f"/api/classrooms/{code}/teams", json={"animal": animal, "color": color})
        assert r.status_code == 201, r.text
        return {"token": r.json()["token"], "nickname": r.json()["team"]["nickname"]}


@pytest.fixture()
def kit(client: TestClient) -> ClassKit:
    return ClassKit(client)
