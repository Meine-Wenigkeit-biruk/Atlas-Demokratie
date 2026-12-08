from __future__ import annotations

from app.services.scoring import Score, score_answer, time_bonus
from app.services.text import contains_profanity, scrub_contact_data


def test_correct_answer_gives_ten_plus_time_bonus() -> None:
    score, streak = score_answer(True, 1_000, 0)
    assert score == Score(base=10, time_bonus=5, streak_bonus=0)
    assert streak == 1


def test_slow_answer_has_no_time_bonus_but_still_scores() -> None:
    score, _ = score_answer(True, 30_000, 0)
    assert (score.base, score.time_bonus) == (10, 0)


def test_time_bonus_is_monotonic_and_capped() -> None:
    values = [time_bonus(ms) for ms in range(0, 15_000, 500)]
    assert values == sorted(values, reverse=True)
    assert max(values) == 5 and min(values) == 0
    assert time_bonus(None) == 0


def test_wrong_answer_never_costs_points_and_resets_streak() -> None:
    score, streak = score_answer(False, 500, 2)
    assert score.total == 0
    assert streak == 0


def test_streak_bonus_every_third_correct_answer() -> None:
    streak = 0
    bonuses = []
    for _ in range(6):
        score, streak = score_answer(True, 20_000, streak)
        bonuses.append(score.streak_bonus)
    assert bonuses == [0, 0, 5, 0, 0, 5]


def test_profanity_filter_and_contact_scrub() -> None:
    assert contains_profanity("Das ist Scheiße")
    assert not contains_profanity("Wir wollen einen Marsch zum Zebrastreifen")
    assert "[entfernt]" in scrub_contact_data("Schreibt an max@example.com oder 0611 123456")


def test_answer_flow_awards_xp_and_blocks_locked_levels(client, db, kit) -> None:  # type: ignore[no-untyped-def]
    from app.models import Question

    db.add_all(
        [
            Question(
                level=1, type="mcq", prompt=f"Frage {i}", options=["a", "b"], correct={"index": 0}, explanation="Weil."
            )
            for i in range(6)
        ]
    )
    db.add(Question(level=2, type="mcq", prompt="L2", options=["a", "b"], correct={"index": 0}, explanation="Weil."))
    db.commit()
    cls = kit.classroom()
    team = kit.team(cls["code"])
    h = {"X-Session-Token": team["token"]}

    q = client.get("/api/levels/1/question", headers=h).json()["question"]
    assert "correct" not in q  # Lösung wird nie mitgeschickt
    r = client.post(
        "/api/answers", headers=h, json={"question_id": q["id"], "given": {"index": 0}, "response_ms": 1000}
    ).json()
    assert r["correct"] is True and r["points"]["total"] == 15 and r["xp"] == 15
    assert client.get("/api/levels/2/question", headers=h).status_code == 403  # noch gesperrt

    # Level 1 mit 70 % bestehen -> Level 2 öffnet
    for _ in range(5):
        qq = client.get("/api/levels/1/question", headers=h).json()["question"]
        client.post("/api/answers", headers=h, json={"question_id": qq["id"], "given": {"index": 0}})
    prog = client.get("/api/me", headers=h).json()["progress"]
    assert prog["levels"][0]["passed"] is True
    assert prog["levels"][1]["unlocked"] is True
    wrong = client.post("/api/answers", headers=h, json={"question_id": q["id"], "given": {"index": 1}}).json()
    assert wrong["correct"] is False and wrong["points"]["total"] == 0
