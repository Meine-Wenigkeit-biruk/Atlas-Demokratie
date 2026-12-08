"""KI-Bürgermeister:in (Ollama) mit Fallback. Fakten kommen immer aus der Datenbank, nie aus der KI."""

from __future__ import annotations

import logging
import re
import threading
import time
from typing import Any

import httpx

from app.config import settings
from app.services.text import scrub_contact_data

log = logging.getLogger("atlas.mayor")

SYSTEM_PROMPT = """Du bist die Bürgermeisterin der Stadt „Beispielstadt“. Du sprichst mit Kindern einer Schulklasse.
Regeln:
- Antworte in höchstens 4 kurzen Sätzen, in einfacher Sprache.
- Sei freundlich und ernsthaft. Mach dich nie über Ideen lustig.
- Prüfe, ob die Stadt zuständig ist. Wenn nicht (z. B. Ferien, Lehrpläne = Land), sage das und nenne die richtige Stelle.
- Nenne ein realistisches Hindernis (Geld, Sicherheit, Platz) und frage, wie die Klasse es lösen würde.
- Erfinde keine Gesetze, Zahlen oder Namen von Personen. Wenn du etwas nicht weißt, sage es.
- Triff keine Entscheidung. Du sagst nur, was die Stadt prüfen würde.
- Keine Politik zwischen Parteien, keine Meinungen zu Parteien oder Politiker:innen."""

HISTORY_LIMIT = 6
DOWN_COOLDOWN_S = 30.0
_down_until = 0.0

# Vorgefertigte Antworten je responsible_level (falls Ollama fehlt oder zu langsam ist).
FALLBACKS: dict[str, list[str]] = {
    "kommune": [
        "Danke für eure Idee! Dafür ist wirklich die Stadt zuständig, das können wir prüfen. "
        "Ein Hindernis ist das Geld im Stadthaushalt. Wie könntet ihr zeigen, dass viele Kinder die Idee gut finden?",
        "Das ist ein ernstes Anliegen, vielen Dank. Die Stadt darf darüber entscheiden und würde Platz und Sicherheit prüfen. "
        "Was würdet ihr tun, wenn nicht genug Platz da ist?",
    ],
    "schule": [
        "Schön, dass ihr euch für eure Schule einsetzt! Das entscheidet die Schule selbst, zum Beispiel in der Schulkonferenz. "
        "Mein Rat: Fragt dort nach und erklärt, warum euch das wichtig ist. Wer müsste noch zustimmen?",
        "Gute Idee! Dafür ist eure Schule zuständig und nicht das Rathaus. "
        "Ein Hindernis kann die Zeit im Stundenplan sein. Wie würdet ihr das lösen?",
    ],
    "land": [
        "Danke für eure Idee! Dafür ist leider nicht die Stadt zuständig, sondern das Bundesland. "
        "Ihr könntet einen Brief an das Kultusministerium oder den Landtag schreiben. Was würdet ihr dort als Grund nennen?",
        "Das ist ein wichtiges Thema. Hier entscheidet das Land, die Stadt darf es nicht. "
        "Ein Hindernis: Die Regel gilt dann für alle Schulen im Land. Wie würdet ihr andere Klassen überzeugen?",
    ],
    "bund": [
        "Danke für eure Idee! Das wird für ganz Deutschland entschieden, also vom Bund. "
        "Die Stadt kann das nicht ändern, aber ihr könnt Abgeordnete im Bundestag schreiben. Was wollt ihr ihnen sagen?",
        "Ein spannendes Thema! Dafür sind die Bundesregierung und der Bundestag zuständig. "
        "Dort müssen viele Menschen zustimmen. Wie könntet ihr noch mehr Unterstützung sammeln?",
    ],
}
DEFAULT_FALLBACK = FALLBACKS["kommune"]


def fallback_answer(level: str | None, turn: int) -> str:
    options = FALLBACKS.get(level or "", DEFAULT_FALLBACK)
    return options[turn % len(options)]


def limit_sentences(text: str, n: int = 4) -> str:
    parts = re.split(r"(?<=[.!?])\s+", text.strip())
    return " ".join(parts[:n]).strip()


def build_messages(context: str, history: list[dict[str, str]]) -> list[dict[str, str]]:
    messages = [{"role": "system", "content": f"{SYSTEM_PROMPT}\n\n{context}"}]
    for m in history[-HISTORY_LIMIT:]:
        content = scrub_contact_data(m["content"][:300])
        messages.append({"role": m["role"], "content": content})
    return messages


def _call_ollama(messages: list[dict[str, str]]) -> str | None:
    payload: dict[str, Any] = {
        "model": settings.ollama_model,
        "messages": messages,
        "stream": False,
        "keep_alive": -1,
        "options": {"temperature": 0.4, "num_predict": 140},
    }
    global _down_until
    if time.monotonic() < _down_until:  # Ollama war eben nicht erreichbar: sofort Fallback
        return None
    try:
        resp = httpx.post(
            f"{settings.ollama_url}/api/chat",
            json=payload,
            timeout=httpx.Timeout(settings.ollama_timeout_s, connect=3.0),
        )
        resp.raise_for_status()
        text = resp.json().get("message", {}).get("content", "")
    except (httpx.ConnectError, httpx.ConnectTimeout) as exc:
        _down_until = time.monotonic() + DOWN_COOLDOWN_S
        log.info("Ollama nicht erreichbar (%s) - Fallback", type(exc).__name__)
        return None
    except httpx.TimeoutException as exc:  # Modell wird gerade geladen: im Hintergrund aufwärmen
        log.info("Ollama zu langsam (%s) - Fallback, Modell wird aufgewärmt", type(exc).__name__)
        warm_up()
        return None
    except (httpx.HTTPError, ValueError) as exc:
        log.info("Ollama nicht verfügbar (%s) - Fallback", type(exc).__name__)
        return None
    text = limit_sentences(text)
    return text or None


def answer(context: str, history: list[dict[str, str]], level: str | None) -> tuple[str, str]:
    """Gibt (Antworttext, Quelle) zurück; Quelle ist "ollama" oder "fallback"."""
    started = time.monotonic()
    text = _call_ollama(build_messages(context, history))
    if text:
        log.info("Ollama-Antwort nach %.1fs", time.monotonic() - started)
        return text, "ollama"
    turns = sum(1 for m in history if m["role"] == "assistant")
    return fallback_answer(level, turns), "fallback"


_warm_lock = threading.Lock()
_warming = False


def warm_up() -> None:
    """Lädt das Modell im Hintergrund in den Speicher (läuft nur einmal gleichzeitig).

    Versucht es weiter, bis das Modell da ist (der Download in ollama-pull kann dauern),
    damit auch die erste Antwort nach einem Kaltstart schnell kommt.
    """
    global _warming
    with _warm_lock:
        if _warming:
            return
        _warming = True

    def run() -> None:
        global _warming
        try:
            for _ in range(480):  # bis zu ca. 2 Stunden
                try:
                    r = httpx.post(
                        f"{settings.ollama_url}/api/chat",
                        timeout=120,
                        json={
                            "model": settings.ollama_model,
                            "stream": False,
                            "keep_alive": -1,
                            "messages": [{"role": "user", "content": "Hallo"}],
                            "options": {"num_predict": 1},
                        },
                    )
                    if r.status_code == 200:
                        log.info("Ollama aufgewärmt")
                        return
                except httpx.HTTPError:
                    pass
                time.sleep(15)
        finally:
            _warming = False

    threading.Thread(target=run, daemon=True).start()
