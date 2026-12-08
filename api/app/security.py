"""PIN-Hashing, Beitritts-Codes und der HMAC für die geheime Wahl."""

from __future__ import annotations

import hashlib
import hmac
import secrets

from app.config import settings

# ohne leicht verwechselbare Zeichen (0/O, 1/I/L)
CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"


def new_join_code() -> str:
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))


def new_pin() -> str:
    return f"{secrets.randbelow(10_000):04d}"


def hash_pin(pin: str) -> str:
    salt = secrets.token_hex(8)
    digest = hashlib.pbkdf2_hmac("sha256", pin.encode(), salt.encode(), 100_000)
    return f"{salt}${digest.hex()}"


def verify_pin(pin: str, stored: str) -> bool:
    try:
        salt, expected = stored.split("$", 1)
    except ValueError:
        return False
    digest = hashlib.pbkdf2_hmac("sha256", pin.encode(), salt.encode(), 100_000)
    return hmac.compare_digest(digest.hex(), expected)


def voter_hash(poll_id: int, session_token: str, secret: str | None = None) -> str:
    """HMAC(poll_id || session_token). Verhindert nur Mehrfachstimmen.

    Es wird bewusst keine team_id gespeichert. Wer den Server-Schlüssel UND alle
    Session-Token kennt, könnte Stimmen zuordnen - das ist im README offen dokumentiert.
    """
    key = (secret or settings.ballot_secret).encode()
    return hmac.new(key, f"{poll_id}|{session_token}".encode(), hashlib.sha256).hexdigest()
