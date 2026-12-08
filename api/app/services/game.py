"""Spiellogik: Fortschritt, Freischaltung, nächste Frage, Antworten, Abzeichen, Rangliste."""

from __future__ import annotations

import random
from typing import Any

from fastapi import HTTPException
from sqlalchemy import Integer, case, func, select
from sqlalchemy.orm import Session

from app.models import (
    AnswerLog,
    Badge,
    Classroom,
    Competence,
    Question,
    Region,
    Team,
    TeamBadge,
)
from app.services.scoring import Score, score_answer

PASS_RATIO = 0.7
MIN_ANSWERS = 5
XP_PER_RANK = 100

LEVELS = [
    {"level": 1, "key": "europa", "title": "Europa", "subtitle": "Unsere Nachbarn"},
    {"level": 2, "key": "deutschland", "title": "Deutschland", "subtitle": "16 Bundesländer"},
    {"level": 3, "key": "hessen", "title": "Hessen", "subtitle": "Kreise und Städte"},
    {"level": 4, "key": "stadt", "title": "Meine Stadt", "subtitle": "Wer entscheidet?"},
    {"level": 5, "key": "schule", "title": "Meine Schule", "subtitle": "Euer Antrag"},
]

LEVEL_KINDS: dict[int, tuple[str, ...]] = {
    1: ("land",),
    2: ("bundesland",),
    3: ("kreis", "stadt"),
}


# --- Fortschritt --------------------------------------------------------------------------


def level_stats(db: Session, team_id: int) -> dict[int, tuple[int, int]]:
    """Level -> (beantwortet, richtig)."""
    rows = db.execute(
        select(
            Question.level,
            func.count(AnswerLog.id),
            func.coalesce(func.sum(case((AnswerLog.is_correct, 1), else_=0).cast(Integer)), 0),
        )
        .join(AnswerLog, AnswerLog.question_id == Question.id)
        .where(AnswerLog.team_id == team_id)
        .group_by(Question.level)
    ).all()
    return {lvl: (int(a), int(c)) for lvl, a, c in rows}


def level_passed(answered: int, correct: int) -> bool:
    return answered >= MIN_ANSWERS and correct / answered >= PASS_RATIO


def unlocked_levels(stats: dict[int, tuple[int, int]], classroom: Classroom) -> list[int]:
    open_levels = [1]
    for lvl in (1, 2, 3):  # Level n+1 öffnet, wenn Level n bestanden ist
        if classroom.unlock_all or level_passed(*stats.get(lvl, (0, 0))):
            open_levels.append(lvl + 1)
    if classroom.unlock_all:
        open_levels = [1, 2, 3, 4]
    if classroom.level5_open:  # Level 5 nur durch Freigabe der Lehrkraft
        open_levels.append(5)
    return sorted(set(open_levels))


def solved_region_ids(db: Session, team_id: int, level: int) -> list[int]:
    rows = db.execute(
        select(Question.region_id)
        .join(AnswerLog, AnswerLog.question_id == Question.id)
        .where(
            AnswerLog.team_id == team_id,
            AnswerLog.is_correct.is_(True),
            Question.level == level,
            Question.region_id.is_not(None),
        )
        .distinct()
    ).all()
    return [r[0] for r in rows]


def level_regions(db: Session, level: int) -> list[Region]:
    kinds = LEVEL_KINDS.get(level)
    if not kinds:
        return []
    return list(db.execute(select(Region).where(Region.kind.in_(kinds)).order_by(Region.id)).scalars())


def progress_for(db: Session, team: Team, classroom: Classroom) -> dict[str, Any]:
    stats = level_stats(db, team.id)
    open_levels = unlocked_levels(stats, classroom)
    levels = []
    for meta in LEVELS:
        answered, correct = stats.get(meta["level"], (0, 0))
        levels.append(
            {
                **meta,
                "answered": answered,
                "correct": correct,
                "passed": level_passed(answered, correct),
                "unlocked": meta["level"] in open_levels,
            }
        )
    return {
        "levels": levels,
        "xp": team.xp,
        "rank": team.xp // XP_PER_RANK + 1,
        "xp_in_rank": team.xp % XP_PER_RANK,
        "xp_per_rank": XP_PER_RANK,
        "badges": badges_of(db, team.id),
    }


def badges_of(db: Session, team_id: int) -> list[dict[str, str | None]]:
    rows = db.execute(
        select(Badge.code, Badge.title, Badge.description, Badge.icon)
        .join(TeamBadge, TeamBadge.badge_id == Badge.id)
        .where(TeamBadge.team_id == team_id)
        .order_by(TeamBadge.earned_at)
    ).all()
    return [{"code": c, "title": t, "description": d, "icon": i} for c, t, d, i in rows]


# --- Fragen ---------------------------------------------------------------------------------


def public_question(db: Session, q: Question) -> dict[str, Any]:
    """Frage ohne Lösung."""
    data: dict[str, Any] = {
        "id": q.id,
        "level": q.level,
        "type": q.type,
        "prompt": q.prompt,
        "options": q.options,
        "difficulty": q.difficulty,
    }
    if q.type == "who_decides" and q.competence_id:
        comp = db.get(Competence, q.competence_id)
        data["icon"] = comp.icon if comp else None
    return data


def next_question(db: Session, team_id: int, level: int) -> Question | None:
    """Erst Unbeantwortetes, danach Wiederholungen; nie dieselbe Frage zweimal direkt hintereinander."""
    questions = list(db.execute(select(Question).where(Question.level == level)).scalars())
    if not questions:
        return None
    answered = {qid for (qid,) in db.execute(select(AnswerLog.question_id).where(AnswerLog.team_id == team_id))}
    fresh = [q for q in questions if q.id not in answered]
    if fresh:
        easy_first = min(q.difficulty for q in fresh)
        pool = [q for q in fresh if q.difficulty <= easy_first + 1]
        return random.choice(pool)
    last = db.scalar(
        select(AnswerLog.question_id).where(AnswerLog.team_id == team_id).order_by(AnswerLog.id.desc()).limit(1)
    )
    pool = [q for q in questions if q.id != last] or questions
    return random.choice(pool)


def is_correct(q: Question, given: dict[str, Any]) -> bool:
    try:
        if q.type == "pick_region":
            return int(given["region_id"]) in set(q.correct["region_ids"])
        if q.type == "mcq":
            return int(given["index"]) == int(q.correct["index"])
        if q.type == "who_decides":
            return str(given["level"]) == q.correct["level"]
    except (KeyError, TypeError, ValueError) as exc:
        raise HTTPException(422, "Ungültige Antwort") from exc
    raise HTTPException(500, "Unbekannter Fragetyp")


def correct_view(db: Session, q: Question) -> dict[str, Any]:
    """Was richtig gewesen wäre (für das Aufleuchten der Karte / der Karte der Antwort)."""
    if q.type == "pick_region":
        regions = db.execute(select(Region.id, Region.name).where(Region.id.in_(q.correct["region_ids"]))).all()
        return {"region_ids": [r[0] for r in regions], "labels": [r[1] for r in regions]}
    if q.type == "mcq":
        return {"index": q.correct["index"], "label": q.options[q.correct["index"]]}
    return {"level": q.correct["level"]}


def current_streak(db: Session, team_id: int) -> int:
    rows = db.execute(
        select(AnswerLog.is_correct).where(AnswerLog.team_id == team_id).order_by(AnswerLog.id.desc()).limit(60)
    ).all()
    streak = 0
    for (ok,) in rows:
        if not ok:
            break
        streak += 1
    return streak


# --- Abzeichen ------------------------------------------------------------------------------


def award(db: Session, team_id: int, code: str) -> dict[str, str | None] | None:
    """Vergibt ein Abzeichen einmalig. Gibt es zurück, wenn es neu ist."""
    badge = db.scalar(select(Badge).where(Badge.code == code))
    if badge is None:
        return None
    if db.get(TeamBadge, (team_id, badge.id)) is not None:
        return None
    db.add(TeamBadge(team_id=team_id, badge_id=badge.id))
    return {"code": badge.code, "title": badge.title, "description": badge.description, "icon": badge.icon}


def _badges_after_answer(db: Session, team: Team, streak: int) -> list[dict[str, str | None]]:
    codes = ["first_step"]
    if streak >= 3:
        codes.append("streak3")
    stats = level_stats(db, team.id)
    for lvl in (1, 2, 3, 4):
        if level_passed(*stats.get(lvl, (0, 0))):
            codes.append(f"level{lvl}_done")
    n_states = db.scalar(select(func.count(Region.id)).where(Region.kind == "bundesland")) or 0
    if n_states and len(solved_region_ids(db, team.id, 2)) >= n_states:
        codes.append("map_master")
    new = [award(db, team.id, c) for c in codes]
    return [b for b in new if b]


# --- Antworten ------------------------------------------------------------------------------


def submit_answer(
    db: Session,
    team: Team,
    classroom: Classroom,
    question_id: int,
    given: dict[str, Any],
    response_ms: int | None,
) -> dict[str, Any]:
    q = db.get(Question, question_id)
    if q is None:
        raise HTTPException(404, "Frage nicht gefunden")
    if q.level not in unlocked_levels(level_stats(db, team.id), classroom):
        raise HTTPException(403, "Dieses Level ist noch nicht freigeschaltet")
    ok = is_correct(q, given)
    streak_before = current_streak(db, team.id)
    score, streak = score_answer(ok, response_ms, streak_before)
    before_unlocked = unlocked_levels(level_stats(db, team.id), classroom)

    db.add(
        AnswerLog(
            team_id=team.id,
            question_id=q.id,
            given=given,
            is_correct=ok,
            response_ms=response_ms if response_ms is None or 0 <= response_ms < 3_600_000 else None,
        )
    )
    db.flush()
    team.xp += score.total
    new_badges = _badges_after_answer(db, team, streak)
    stats = level_stats(db, team.id)
    after_unlocked = unlocked_levels(stats, classroom)
    answered, correct = stats.get(q.level, (0, 0))
    db.commit()
    return {
        "correct": ok,
        "explanation": q.explanation,
        "correct_answer": correct_view(db, q),
        "points": _points(score),
        "streak": streak,
        "xp": team.xp,
        "rank": team.xp // XP_PER_RANK + 1,
        "xp_in_rank": team.xp % XP_PER_RANK,
        "new_badges": new_badges,
        "level": {
            "level": q.level,
            "answered": answered,
            "correct": correct,
            "passed": level_passed(answered, correct),
        },
        "newly_unlocked": [lv for lv in after_unlocked if lv not in before_unlocked],
    }


def _points(score: Score) -> dict[str, int]:
    return {"base": score.base, "time": score.time_bonus, "streak": score.streak_bonus, "total": score.total}


# --- Rangliste ------------------------------------------------------------------------------


def leaderboard(db: Session, classroom_id: int) -> list[dict[str, Any]]:
    teams = db.execute(
        select(Team).where(Team.classroom_id == classroom_id).order_by(Team.xp.desc(), Team.id)
    ).scalars()
    out = []
    for i, t in enumerate(teams, start=1):
        out.append({"id": t.id, "nickname": t.nickname, "avatar": t.avatar, "color": t.color, "xp": t.xp, "rank": i})
    return out


def recent_answers(db: Session, classroom_id: int, limit: int = 6) -> list[dict[str, Any]]:
    rows = db.execute(
        select(
            AnswerLog.id,
            Team.nickname,
            Team.avatar,
            Team.color,
            AnswerLog.is_correct,
            Question.level,
            Question.prompt,
            Question.type,
        )
        .join(Team, Team.id == AnswerLog.team_id)
        .join(Question, Question.id == AnswerLog.question_id)
        .where(Team.classroom_id == classroom_id)
        .order_by(AnswerLog.id.desc())
        .limit(limit)
    ).all()
    return [
        {"id": i, "nickname": n, "avatar": a, "color": c, "correct": ok, "level": lv, "prompt": p[:70], "type": t}
        for i, n, a, c, ok, lv, p, t in rows
    ]
