"""Kindertexte: kürzen, Beleidigungsfilter, einfache Entfernung von Kontaktdaten."""

from __future__ import annotations

import re

from fastapi import HTTPException

MAX_CHARS = 300

# Wortanfänge (nach Normalisierung). Bewusst kurz und konservativ gehalten.
_BAD_PREFIXES = (
    "scheiss",
    "arsch",
    "fick",
    "idiot",
    "vollidiot",
    "depp",
    "hurensohn",
    "hure",
    "wichs",
    "fotze",
    "schlampe",
    "spast",
    "nazi",
    "kack",
    "trottel",
    "dummkopf",
    "dreckssau",
)
_BAD_EXACT = {"mongo", "mongos", "hure", "huren"}

_EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
_PHONE = re.compile(r"(?<!\d)(?:\+?\d[\d /-]{6,}\d)(?!\d)")


def _normalize(word: str) -> str:
    table = str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"})
    return re.sub(r"[^a-z]", "", word.lower().translate(table))


def contains_profanity(text: str) -> bool:
    for raw in re.split(r"\s+", text):
        word = _normalize(raw)
        if not word:
            continue
        if word in _BAD_EXACT or word.startswith(_BAD_PREFIXES):
            return True
    return False


def scrub_contact_data(text: str) -> str:
    """Entfernt E-Mail-Adressen und Telefonnummern, bevor Text an die KI geht."""
    return _PHONE.sub("[entfernt]", _EMAIL.sub("[entfernt]", text))


def clean_child_text(value: str, *, max_chars: int = MAX_CHARS, field: str = "Text") -> str:
    """Kürzt auf max_chars und lehnt Beleidigungen freundlich ab."""
    text = " ".join(value.split())[:max_chars].strip()
    if contains_profanity(text):
        raise HTTPException(422, f"{field}: Bitte schreibt freundlich und ohne Schimpfwörter.")
    return text
