"""Seed: Regionen, Kompetenzen, Fragen, Abzeichen und (optional) Demo-Daten. Idempotent."""

from __future__ import annotations

import csv
import json
import random
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.config import settings
from app.db import SessionLocal
from app.models import (
    Badge,
    Ballot,
    Classroom,
    Competence,
    DeviceSession,
    Poll,
    Proposal,
    ProposalEvent,
    ProposalSupport,
    Question,
    Region,
    RegionNeighbor,
    School,
    Team,
)
from app.security import hash_pin
from app.services.avatars import build_nickname

LEVELS = ["eu", "bund", "land", "kommune", "schule"]

BADGES = [
    ("first_step", "Erster Schritt", "Du hast deine erste Frage beantwortet.", "👣"),
    ("streak3", "Serienstar", "Drei richtige Antworten hintereinander.", "🔥"),
    ("map_master", "Landkarten-Profi", "Alle Bundesländer gefunden.", "🗺️"),
    ("level1_done", "Europa geschafft", "Level 1 mit 70 % bestanden.", "🌍"),
    ("level2_done", "Deutschland geschafft", "Level 2 mit 70 % bestanden.", "🏞️"),
    ("level3_done", "Hessen geschafft", "Level 3 mit 70 % bestanden.", "🏰"),
    ("level4_done", "Stadt geschafft", "Level 4 mit 70 % bestanden.", "🏙️"),
    ("proposer", "Ideen-Macher", "Ihr habt einen Antrag geschrieben.", "💡"),
    ("mayor_talk", "Rathaus-Gespräch", "Ihr habt mit der Bürgermeister:in gesprochen.", "🎙️"),
    ("supporter", "Unterstützer", "Ihr habt einen Antrag einer anderen Klasse unterstützt.", "🤝"),
]


def _csv(name: str) -> list[dict[str, str]]:
    with (Path(settings.seed_dir) / name).open(encoding="utf-8", newline="") as fh:
        return list(csv.DictReader(fh))


def seed_badges(db: Session) -> None:
    existing = {c for (c,) in db.execute(select(Badge.code))}
    for code, title, desc, icon in BADGES:
        if code not in existing:
            db.add(Badge(code=code, title=title, description=desc, icon=icon))
    db.commit()


def seed_regions(db: Session) -> dict[str, Region]:
    rows = _csv("regions.csv")
    by_code: dict[str, Region] = {}
    for row in rows:
        region = Region(
            code=row["code"],
            kind=row["kind"],
            name=row["name"],
            capital=row["capital"] or None,
            tile_x=int(row["tile_x"]),
            tile_y=int(row["tile_y"]),
            emoji=row["emoji"] or None,
        )
        db.add(region)
        by_code[row["code"]] = region
    db.flush()
    pairs: set[tuple[int, int]] = set()
    for row in rows:
        region = by_code[row["code"]]
        if row["parent"]:
            region.parent_id = by_code[row["parent"]].id
        for n_code in filter(None, row["neighbors"].split(";")):
            other = by_code[n_code]
            pairs.add((region.id, other.id))
            pairs.add((other.id, region.id))  # Nachbarschaft ist symmetrisch
    for a, b in sorted(pairs):
        db.add(RegionNeighbor(region_id=a, neighbor_id=b))
    db.flush()
    return by_code


def seed_competence(db: Session) -> list[Competence]:
    items = []
    for row in _csv("competence.csv"):
        comp = Competence(
            task=row["task"],
            gov_level=row["gov_level"],
            explanation_kid=row["explanation_kid"],
            icon=row["icon"],
            source_note=row["source_note"],
            reviewed_at=None,  # bewusst NULL: muss von einer Lehrkraft gegengelesen werden
        )
        db.add(comp)
        items.append(comp)
    db.flush()
    return items


def _shuffled(rng: random.Random, items: list[str], correct: str, n: int = 4) -> tuple[list[str], int]:
    wrong = [i for i in items if i != correct]
    options = [*rng.sample(wrong, n - 1), correct]
    rng.shuffle(options)
    return options, options.index(correct)


def seed_questions(db: Session, regions: dict[str, Region], comps: list[Competence]) -> None:
    rng = random.Random(42)  # deterministisch
    qs: list[Question] = []

    def add(**kw: object) -> None:
        qs.append(Question(**kw))  # type: ignore[arg-type]

    countries = [r for r in regions.values() if r.kind == "land"]
    states = [r for r in regions.values() if r.kind == "bundesland"]
    hessen = [r for r in regions.values() if r.kind in ("kreis", "stadt")]
    neighbours = [r for r in countries if r.code not in ("DE", "NO", "SE", "UK", "ES", "IT", "HU")]

    # Level 1: Europa
    ids1 = [r.id for r in countries]
    for c in countries:
        add(
            level=1,
            type="pick_region",
            prompt=f"Tippe auf {c.name}!",
            options={"region_ids": ids1},
            correct={"region_ids": [c.id]},
            explanation=f"{c.name} liegt in Europa. Die Hauptstadt ist {c.capital}.",
            difficulty=1 if c.code in ("DE", "FR", "IT", "ES", "UK") else 2,
            region_id=c.id,
        )
    add(
        level=1,
        type="pick_region",
        prompt="Tippe auf ein Nachbarland von Deutschland!",
        options={"region_ids": ids1},
        correct={"region_ids": [r.id for r in neighbours]},
        explanation="Deutschland hat 9 Nachbarländer: Dänemark, Polen, Tschechien, Österreich, "
        "die Schweiz, Frankreich, Luxemburg, Belgien und die Niederlande.",
        difficulty=2,
    )
    for direction, codes in {
        "Norden": ["DK"],
        "Westen": ["NL", "BE", "LU", "FR"],
        "Süden": ["CH", "AT"],
        "Osten": ["PL", "CZ"],
    }.items():
        add(
            level=1,
            type="pick_region",
            prompt=f"Tippe auf ein Land, das im {direction} an Deutschland grenzt!",
            options={"region_ids": ids1},
            correct={"region_ids": [regions[c].id for c in codes]},
            explanation="Gut gesucht! Die Nachbarländer liegen rund um Deutschland: "
            + ", ".join(regions[c].name for c in codes)
            + " grenzt im "
            + direction
            + " an.",
            difficulty=2,
        )
    caps = [c.capital for c in countries if c.capital]
    for c in neighbours:
        opts, idx = _shuffled(rng, caps, c.capital or "")
        add(
            level=1,
            type="mcq",
            prompt=f"Was ist die Hauptstadt von {c.name}?",
            options=opts,
            correct={"index": idx},
            explanation=f"Die Hauptstadt von {c.name} ist {c.capital}.",
            difficulty=2,
            region_id=c.id,
        )

    # Level 2: Deutschland
    ids2 = [r.id for r in states]
    for s in states:
        add(
            level=2,
            type="pick_region",
            prompt=f"Tippe {s.name} an!",
            options={"region_ids": ids2},
            correct={"region_ids": [s.id]},
            explanation=f"{s.name} hat die Hauptstadt {s.capital}.",
            difficulty=1,
            region_id=s.id,
        )
    state_caps = [s.capital for s in states if s.capital]
    for s in states:
        opts, idx = _shuffled(rng, state_caps, s.capital or "")
        add(
            level=2,
            type="mcq",
            prompt=f"Was ist die Hauptstadt von {s.name}?",
            options=opts,
            correct={"index": idx},
            explanation=f"{s.capital} ist die Hauptstadt von {s.name}.",
            difficulty=2,
            region_id=s.id,
        )
    neigh_map: dict[int, list[int]] = {}
    for rn in db.execute(select(RegionNeighbor)).scalars():
        neigh_map.setdefault(rn.region_id, []).append(rn.neighbor_id)
    id_to_region = {r.id: r for r in regions.values()}
    for code in ["DE-BY", "DE-HE", "DE-SN", "DE-SL", "DE-BW", "DE-NW", "DE-ST", "DE-SH"]:
        s = regions[code]
        near = [n for n in neigh_map.get(s.id, []) if id_to_region[n].kind == "bundesland"]
        add(
            level=2,
            type="pick_region",
            prompt=f"Tippe auf ein Bundesland, das an {s.name} grenzt!",
            options={"region_ids": ids2},
            correct={"region_ids": near},
            explanation=f"{s.name} grenzt an: " + ", ".join(sorted(id_to_region[n].name for n in near)) + ".",
            difficulty=3,
        )

    # Level 3: Hessen
    ids3 = [r.id for r in hessen]
    for h in hessen:
        if h.kind == "stadt":
            expl = f"{h.name} ist eine kreisfreie Stadt in Hessen."
            if h.code == "HE-WI":
                expl = "Wiesbaden ist die Landeshauptstadt von Hessen. Dort sitzt der Landtag."
        else:
            expl = f"{h.name} ist ein Landkreis in Hessen. Der Sitz ist in {h.capital}."
        add(
            level=3,
            type="pick_region",
            prompt=f"Tippe auf {h.name}!",
            options={"region_ids": ids3},
            correct={"region_ids": [h.id]},
            explanation=expl,
            difficulty=2,
            region_id=h.id,
        )

    # handgeschriebene Multiple-Choice-Fragen (Level 1-3)
    for m in json.loads((Path(settings.seed_dir) / "mcq.json").read_text(encoding="utf-8")):
        add(
            level=m["level"],
            type="mcq",
            prompt=m["prompt"],
            options=m["options"],
            correct={"index": m["correct"]},
            explanation=m["explanation"],
            difficulty=m["difficulty"],
        )

    # Level 3: "Was entscheidet das Land?" und Level 4: "Wer entscheidet?"
    for comp in comps:
        if comp.gov_level == "land":
            add(
                level=3,
                type="who_decides",
                prompt=comp.task,
                options=LEVELS,
                correct={"level": comp.gov_level},
                explanation=comp.explanation_kid,
                difficulty=2,
                competence_id=comp.id,
            )
        add(
            level=4,
            type="who_decides",
            prompt=comp.task,
            options=LEVELS,
            correct={"level": comp.gov_level},
            explanation=comp.explanation_kid,
            difficulty=2,
            competence_id=comp.id,
        )
    db.add_all(qs)
    db.flush()


def seed_content(db: Session) -> bool:
    seed_badges(db)
    if db.scalar(select(func.count(Region.id))):
        return False
    regions = seed_regions(db)
    comps = seed_competence(db)
    seed_questions(db, regions, comps)
    db.commit()
    return True


# --- Demo-Daten ---------------------------------------------------------------------------


# Feste Demo-Zugänge (nur mit SEED_DEMO=1): Lehrkraft DEMO4B/1234 und zwei Schüler-Teams.
DEMO_CODE = "DEMO4B"
DEMO_PIN = "1234"
DEMO_TEAMS: list[tuple[str, str, str]] = [
    # (Tier, Farbe, fester Geräte-Token)
    ("fuchs", "rot", "d3a10000-0000-4000-8000-000000000001"),
    ("eule", "blau", "d3a10000-0000-4000-8000-000000000002"),
]


def _class(db: Session, school: School, name: str, code: str, pin: str = DEMO_PIN) -> Classroom:
    c = Classroom(school_id=school.id, name=name, join_code=code, teacher_pin_hash=hash_pin(pin))
    db.add(c)
    db.flush()
    return c


def _ballots(db: Session, poll: Poll, yes: int, no: int, abstain: int) -> None:
    for choice, n in (("yes", yes), ("no", no), ("abstain", abstain)):
        for _ in range(n):
            # zufällige Hashes: kein Bezug zu Teams, wie im echten Betrieb
            db.add(Ballot(poll_id=poll.id, voter_hash=secrets.token_hex(32), choice=choice))


def seed_demo(db: Session) -> bool:
    if db.scalar(select(func.count(School.id))):
        return False
    now = datetime.now(UTC)
    school = School(name="Beispielschule (Demo)")
    db.add(school)
    db.flush()
    demo_b = _class(db, school, "4b", DEMO_CODE)
    _class(db, school, "5a", "DEMO5A")
    c3c = _class(db, school, "3c", "KLA3CX")
    c6a = _class(db, school, "6a", "KLA6AX")
    c7b = _class(db, school, "7b", "KLA7BX")
    c8d = _class(db, school, "8d", "KLA8DX")
    demo_b.level5_open = False
    for animal, color, token in DEMO_TEAMS:
        nickname, avatar, hexcol = build_nickname(animal, color)
        t = Team(classroom_id=demo_b.id, nickname=nickname, avatar=avatar, color=hexcol)
        db.add(t)
        db.flush()
        db.add(DeviceSession(token=uuid.UUID(token), team_id=t.id))
    for cls, nick, av, col, xp in [
        (c3c, "Blauer Igel", "🦔", "#3B82F6", 140),
        (c6a, "Gelber Löwe", "🦁", "#FFC93C", 95),
        (c7b, "Grüne Eule", "🦉", "#22A06B", 60),
    ]:
        db.add(Team(classroom_id=cls.id, nickname=nick, avatar=av, color=col, xp=xp))

    comps = {c.task: c for c in db.execute(select(Competence)).scalars()}
    zebra = comps.get("Ein Zebrastreifen in einer Straße der Stadt")
    bike = comps.get("Neue Fahrradwege in der Stadt")
    ferien = comps.get("Die Schulferien in unserem Bundesland")

    def proposal(
        cls: Classroom,
        title: str,
        problem: str,
        wish: str,
        level: str,
        body: str,
        comp: Competence | None,
        status: str,
        supporters: list[Classroom],
        votes: tuple[int, int, int],
        days_ago: int,
        reason: str | None = None,
    ) -> Proposal:
        p = Proposal(
            classroom_id=cls.id,
            title=title,
            problem=problem,
            wish=wish,
            responsible_level=level,
            responsible_body=body,
            competence_id=comp.id if comp else None,
            status=status,
            quorum=3,
            decision_reason=reason,
            created_at=now - timedelta(days=days_ago),
        )
        db.add(p)
        db.flush()
        poll = Poll(
            proposal_id=p.id,
            status="closed",
            opened_at=now - timedelta(days=days_ago),
            closed_at=now - timedelta(days=days_ago, hours=-1),
        )
        db.add(poll)
        db.flush()
        _ballots(db, poll, *votes)
        events: list[tuple[str, str]] = [
            ("created", "Antrag geschrieben"),
            ("level_set", f"Zuständig: {body}"),
            ("poll_opened", "Geheime Abstimmung geöffnet"),
            ("poll_closed", f"Ergebnis: {votes[0]} Ja, {votes[1]} Nein, {votes[2]} Enthaltungen"),
        ]
        for s in supporters:
            db.add(ProposalSupport(proposal_id=p.id, classroom_id=s.id))
            events.append(("supported", f"Klasse {s.name} unterstützt den Antrag"))
        if status in ("submitted", "in_review", "accepted", "declined"):
            p.submitted_at = now - timedelta(days=days_ago - 1)
            events.append(("submitted", "Quorum erreicht, Antrag eingereicht"))
        if status in ("accepted", "declined"):
            p.decided_at = now - timedelta(hours=3)
            events.append(("answered", ("Angenommen: " if status == "accepted" else "Abgelehnt: ") + (reason or "")))
        for i, (kind, note) in enumerate(events):
            db.add(
                ProposalEvent(
                    proposal_id=p.id, kind=kind, note=note, created_at=now - timedelta(days=days_ago, minutes=-i * 7)
                )
            )
        return p

    proposal(
        c6a,
        "Zebrastreifen vor der Schule",
        "Viele Kinder müssen die Straße vor der Schule überqueren. " "Die Autos fahren schnell.",
        "Wir wünschen uns einen Zebrastreifen.",
        "kommune",
        "Stadtverwaltung",
        zebra,
        "open_for_support",
        [c3c, c7b],
        (17, 4, 3),
        4,
    )
    proposal(
        c3c,
        "Mehr Fahrradständer",
        "Morgens sind die Fahrradständer voll und Räder liegen im Weg.",
        "Wir wünschen uns mehr Fahrradständer am Schulhof.",
        "kommune",
        "Schulträger (Stadt)",
        bike,
        "accepted",
        [c6a, c7b, c8d],
        (21, 2, 1),
        9,
        "Die Stadt prüft den Platz am Zaun und stellt zehn neue Ständer auf. Danke für die gute Idee! "
        "(Beispieltext für die Demo)",
    )
    proposal(
        c7b,
        "Längere Sommerferien",
        "Wir finden, die Sommerferien sind zu kurz.",
        "Wir wünschen uns eine Woche mehr Ferien.",
        "land",
        "Kultusministerium",
        ferien,
        "declined",
        [c3c, c6a, c8d],
        (19, 3, 2),
        14,
        "Die Ferien werden für das ganze Bundesland festgelegt. Eine einzelne Schule kann das nicht ändern, "
        "aber ihr dürft euren Wunsch an den Landtag schreiben. (Beispieltext für die Demo)",
    )
    db.commit()
    return True


def reset_demo(db: Session) -> None:
    """Löscht alle Schul-, Klassen- und Spieldaten und spielt den Demo-Stand neu ein (Inhalte bleiben)."""
    db.execute(text("TRUNCATE school RESTART IDENTITY CASCADE"))
    db.commit()
    seed_demo(db)


def main() -> None:
    with SessionLocal() as db:
        created = seed_content(db)
        print(f"[seed] Inhalte: {'neu eingespielt' if created else 'bereits vorhanden'}", flush=True)
        if settings.seed_demo:
            if settings.demo_reset_on_start:
                reset_demo(db)
                print("[seed] Demo-Daten: bei jedem Start zurückgesetzt (DEMO_RESET_ON_START=1)", flush=True)
            else:
                demo = seed_demo(db)
                print(f"[seed] Demo-Daten: {'neu eingespielt' if demo else 'bereits vorhanden'}", flush=True)


if __name__ == "__main__":
    main()
