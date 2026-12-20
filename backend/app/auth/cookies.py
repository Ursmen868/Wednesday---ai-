import os
from itsdangerous import URLSafeTimedSerializer, BadSignature

from ..config import get_session_secret_key

COOKIE_NAME = "hellbot_session"
COOKIE_MAX_AGE = 12 * 60 * 60
COOKIE_SALT = "hell-bot-session-v1"


def _serializer():
    secret = get_session_secret_key()

    if len(secret) < 40:
        raise RuntimeError("Session signing key is missing or invalid")

    return URLSafeTimedSerializer(
        secret_key=secret,
        salt=COOKIE_SALT,
    )


def sign_session_token(token: str) -> str:
    return _serializer().dumps(token)


def unsign_session_cookie(cookie: str | None) -> str | None:
    if not cookie:
        return None

    try:
        token = _serializer().loads(
            cookie,
            max_age=COOKIE_MAX_AGE,
        )
        return token if isinstance(token, str) else None
    except (BadSignature, TypeError, ValueError):
        return None
