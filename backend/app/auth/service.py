import re
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from .store import (create_session, create_user, delete_session, get_session, get_user_by_login, get_user_by_id, save_account_credentials)

_password_hasher = PasswordHasher()
_DUMMY_PASSWORD_HASH = _password_hasher.hash(secrets.token_urlsafe(32))
SESSION_DURATION = timedelta(hours=12)
MIN_PASSWORD_LENGTH = 12
MAX_PASSWORD_LENGTH = 128
USERNAME_PATTERN = re.compile(r"^[a-z0-9_-]{3,32}$")
EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")

def register_user(username, email, password):
    username = username.strip().lower() if isinstance(username,str) else ""
    email = email.strip().lower() if isinstance(email,str) else ""

    if not USERNAME_PATTERN.fullmatch(username):
        raise ValueError("Username must be 3–32 characters: lowercase letters, numbers, _ or -")
    if len(email) > 254 or not EMAIL_PATTERN.fullmatch(email):
        raise ValueError("Enter a valid email address")
    if not isinstance(password,str) or not MIN_PASSWORD_LENGTH <= len(password) <= MAX_PASSWORD_LENGTH:
        raise ValueError("Password must be between 12 and 128 characters")

    password_hash = _password_hasher.hash(password)
    try:
        return create_user(username,email,password_hash)
    except sqlite3.IntegrityError:
        raise ValueError("Username or email is already registered")

def _perform_dummy_password_verification(password):
    try:
        _password_hasher.verify(_DUMMY_PASSWORD_HASH, password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        pass


def authenticate_user(login, password):
    if not isinstance(login, str) or not isinstance(password, str):
        return None

    login = login.strip().lower()
    if not login or len(login) > 254 or len(password) > MAX_PASSWORD_LENGTH:
        return None

    user = get_user_by_login(login)
    if not user or not user["is_active"]:
        _perform_dummy_password_verification(password)
        return None

    try:
        valid = _password_hasher.verify(user["password_hash"], password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return None

    if not valid:
        return None

    return {
        "id": user["id"],
        "username": user["username"],
        "email": user["email"],
        "is_active": bool(user["is_active"]),
    }

def create_authenticated_session(user_id):
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + SESSION_DURATION
    create_session(token,user_id,expires_at)
    return token,expires_at

def validate_session(token):
    if not token or not isinstance(token,str):
        return None
    return get_session(token)

def revoke_session(token):
    if not token or not isinstance(token,str):
        return False
    return delete_session(token)


def update_account_credentials(
    user_id,
    current_password,
    username=None,
    new_password=None,
):
    user = get_user_by_id(user_id)

    if not user or not user["is_active"]:
        raise ValueError("Account is unavailable")

    if not isinstance(current_password, str) or not current_password:
        raise ValueError("Current password is required")

    try:
        valid = _password_hasher.verify(
            user["password_hash"],
            current_password,
        )
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        valid = False

    if not valid:
        raise ValueError("Current password is incorrect")

    if username is None and new_password is None:
        raise ValueError("Enter a new username or password")

    if username is None:
        username = user["username"]
    else:
        username = (
            username.strip().lower()
            if isinstance(username, str)
            else ""
        )

        if not USERNAME_PATTERN.fullmatch(username):
            raise ValueError(
                "Username must be 3–32 characters: "
                "lowercase letters, numbers, _ or -"
            )

    if new_password is None:
        password_hash = user["password_hash"]
    else:
        if not isinstance(new_password, str) or not (
            MIN_PASSWORD_LENGTH <= len(new_password) <= MAX_PASSWORD_LENGTH
        ):
            raise ValueError(
                "Password must be between 12 and 128 characters"
            )

        password_hash = _password_hasher.hash(new_password)

    try:
        updated = save_account_credentials(
            user_id,
            username,
            password_hash,
        )
    except sqlite3.IntegrityError:
        raise ValueError("That username is already in use")

    if updated is None:
        raise ValueError("Account is unavailable")

    return {
        "id": updated["id"],
        "username": updated["username"],
        "email": updated["email"],
        "is_active": bool(updated["is_active"]),
    }
