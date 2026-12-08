"""Punkte: +10 richtig, Zeitbonus bis +5, Serienbonus alle 3 richtigen Antworten, kein Abzug."""

from __future__ import annotations

from dataclasses import dataclass

BASE_POINTS = 10
MAX_TIME_BONUS = 5
FAST_MS = 2_000  # bis hierhin volle 5 Bonuspunkte
SLOW_MS = 12_000  # ab hier kein Zeitbonus mehr
STREAK_EVERY = 3
STREAK_BONUS = 5


@dataclass(frozen=True)
class Score:
    base: int = 0
    time_bonus: int = 0
    streak_bonus: int = 0

    @property
    def total(self) -> int:
        return self.base + self.time_bonus + self.streak_bonus


def time_bonus(response_ms: int | None) -> int:
    if response_ms is None or response_ms < 0:
        return 0
    if response_ms <= FAST_MS:
        return MAX_TIME_BONUS
    if response_ms >= SLOW_MS:
        return 0
    share = 1 - (response_ms - FAST_MS) / (SLOW_MS - FAST_MS)
    return round(MAX_TIME_BONUS * share)


def score_answer(correct: bool, response_ms: int | None, streak_before: int) -> tuple[Score, int]:
    """Gibt (Punkte, neue Serie) zurück. Falsche Antworten kosten nichts, setzen aber die Serie zurück."""
    if not correct:
        return Score(), 0
    streak = streak_before + 1
    bonus = STREAK_BONUS if streak % STREAK_EVERY == 0 else 0
    return Score(BASE_POINTS, time_bonus(response_ms), bonus), streak
