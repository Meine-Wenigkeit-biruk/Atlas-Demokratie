"""Pydantic-v2-Schemas für Eingaben (Antworten sind einfache, typisierte Dicts)."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

GovLevel = Literal["schule", "kommune", "land", "bund"]


class ClassroomCreate(BaseModel):
    name: str = Field(min_length=1, max_length=20, description='z. B. "4b" - kein Personenbezug')
    school_name: str = Field(default="Meine Schule", min_length=1, max_length=80)
    pin: str | None = Field(default=None, pattern=r"^\d{4}$")


class TeamCreate(BaseModel):
    animal: str
    color: str


class TeacherLogin(BaseModel):
    code: str
    pin: str


class ClassroomSettings(BaseModel):
    unlock_all: bool | None = None
    level5_open: bool | None = None


class AnswerIn(BaseModel):
    question_id: int
    given: dict[str, Any]
    response_ms: int | None = Field(default=None, ge=0)


class ProposalCreate(BaseModel):
    title: str = Field(min_length=3, max_length=100)
    problem: str = Field(min_length=3, max_length=300)
    wish: str = Field(min_length=3, max_length=300)
    competence_id: int | None = None
    quorum: int = Field(default=3, ge=1, le=20)


class LevelChoice(BaseModel):
    level: GovLevel
    body: str | None = Field(default=None, max_length=60)
    confirm: bool = False


class VoteIn(BaseModel):
    choice: Literal["yes", "no", "abstain"]


class AnswerProposal(BaseModel):
    status: Literal["accepted", "declined", "in_review"]
    reason: str = Field(default="", max_length=600)


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=2000)


class MayorChatIn(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=40)
