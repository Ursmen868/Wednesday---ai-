import time
from collections import defaultdict
from threading import Lock

MAX_FAILED_ATTEMPTS = 5
LOCKOUT_SECONDS = 15 * 60

_attempts = defaultdict(list)
_locked_until = {}
_guard = Lock()


def is_locked(client_key: str) -> bool:
    now = time.monotonic()

    with _guard:
        until = _locked_until.get(client_key, 0)

        if until <= now:
            _locked_until.pop(client_key, None)
            return False

        return True


def record_failure(client_key: str) -> bool:
    now = time.monotonic()

    with _guard:
        attempts = [
            stamp for stamp in _attempts[client_key]
            if now - stamp < LOCKOUT_SECONDS
        ]

        attempts.append(now)
        _attempts[client_key] = attempts

        if len(attempts) >= MAX_FAILED_ATTEMPTS:
            _locked_until[client_key] = now + LOCKOUT_SECONDS
            return True

        return False


def reset_attempts(client_key: str) -> None:
    with _guard:
        _attempts.pop(client_key, None)
        _locked_until.pop(client_key, None)
