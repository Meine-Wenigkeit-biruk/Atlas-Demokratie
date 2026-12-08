"""Tiernamen + Farben für anonyme Teams ("Roter Fuchs")."""

from __future__ import annotations

# key, emoji, Name, grammatisches Geschlecht
ANIMALS: list[tuple[str, str, str, str]] = [
    ("fuchs", "🦊", "Fuchs", "m"),
    ("eule", "🦉", "Eule", "f"),
    ("panda", "🐼", "Panda", "m"),
    ("igel", "🦔", "Igel", "m"),
    ("hase", "🐰", "Hase", "m"),
    ("delfin", "🐬", "Delfin", "m"),
    ("loewe", "🦁", "Löwe", "m"),
    ("pinguin", "🐧", "Pinguin", "m"),
    ("frosch", "🐸", "Frosch", "m"),
    ("katze", "🐱", "Katze", "f"),
    ("elefant", "🐘", "Elefant", "m"),
    ("schmetterling", "🦋", "Schmetterling", "m"),
    ("krake", "🐙", "Krake", "m"),
    ("einhorn", "🦄", "Einhorn", "n"),
    ("drache", "🐲", "Drache", "m"),
    ("baer", "🐻", "Bär", "m"),
]

# key, Adjektiv-Stamm, Hex
COLORS: list[tuple[str, str, str]] = [
    ("rot", "Rot", "#E5484D"),
    ("blau", "Blau", "#3B82F6"),
    ("gruen", "Grün", "#22A06B"),
    ("gelb", "Gelb", "#F5B700"),
    ("orange", "Orange", "#FF7F3F"),
    ("lila", "Lila", "#8B5CF6"),
    ("pink", "Pink", "#EC4899"),
    ("tuerkis", "Türkis", "#1FB5A5"),
]

_ENDINGS = {"m": "er", "f": "e", "n": "es"}
_INVARIABLE = {"lila"}


def build_nickname(animal_key: str, color_key: str) -> tuple[str, str, str]:
    """Gibt (Spitzname, Emoji, Hex-Farbe) zurück oder wirft KeyError bei unbekannten Schlüsseln."""
    animal = next(a for a in ANIMALS if a[0] == animal_key)
    color = next(c for c in COLORS if c[0] == color_key)
    stem = color[1][:-1] if color[1].endswith("e") else color[1]  # Orange -> Orang-er
    adjective = color[1] if color[0] in _INVARIABLE else stem + _ENDINGS[animal[3]]
    return f"{adjective} {animal[2]}", animal[1], color[2]


def catalog() -> dict[str, list[dict[str, str]]]:
    return {
        "animals": [{"key": k, "emoji": e, "name": n} for k, e, n, _ in ANIMALS],
        "colors": [{"key": k, "name": n, "hex": h} for k, n, h in COLORS],
    }
