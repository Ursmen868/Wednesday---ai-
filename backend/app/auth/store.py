import hashlib
from datetime import datetime, timezone
from ..memory.store import get_connection

def _utc_now():
    return datetime.now(timezone.utc)

def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()

def initialize_auth():
    # Legacy authentication tables are deliberately preserved.
    with get_connection() as db:
        db.execute("PRAGMA foreign_keys = ON")
        db.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL COLLATE NOCASE UNIQUE,
                email TEXT NOT NULL COLLATE NOCASE UNIQUE,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1))
            )
        """)
        db.execute("""
            CREATE TABLE IF NOT EXISTS account_sessions (
                token_hash TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                created_at TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        """)
        db.execute("""
            CREATE INDEX IF NOT EXISTS idx_account_sessions_expiry
            ON account_sessions(expires_at)
        """)
        db.execute("""
            CREATE INDEX IF NOT EXISTS idx_account_sessions_user
            ON account_sessions(user_id)
        """)

def create_user(username, email, password_hash):
    now = _utc_now().isoformat()
    with get_connection() as db:
        cur = db.execute("""
            INSERT INTO users(username,email,password_hash,created_at,updated_at,is_active)
            VALUES(?,?,?,?,?,1)
        """, (username,email,password_hash,now,now))
        row = db.execute("""
            SELECT id,username,email,is_active,created_at
            FROM users WHERE id=?
        """, (cur.lastrowid,)).fetchone()
    return dict(row)

def get_user_by_login(login):
    with get_connection() as db:
        row = db.execute("""
            SELECT id,username,email,password_hash,is_active,created_at
            FROM users
            WHERE username=? COLLATE NOCASE OR email=? COLLATE NOCASE
            LIMIT 1
        """, (login,login)).fetchone()
    return dict(row) if row else None

def create_session(token, user_id, expires_at):
    now = _utc_now()
    with get_connection() as db:
        db.execute("""
            INSERT INTO account_sessions(token_hash,user_id,created_at,expires_at)
            VALUES(?,?,?,?)
        """, (_token_hash(token),user_id,now.isoformat(),
              expires_at.astimezone(timezone.utc).isoformat()))

def get_session(token):
    with get_connection() as db:
        row = db.execute("""
            SELECT s.user_id,s.expires_at,u.username,u.email,u.is_active
            FROM account_sessions s JOIN users u ON u.id=s.user_id
            WHERE s.token_hash=?
        """, (_token_hash(token),)).fetchone()

    if row is None:
        return None

    try:
        if datetime.fromisoformat(row["expires_at"]) <= _utc_now():
            delete_session(token)
            return None
    except (TypeError, ValueError):
        delete_session(token)
        return None

    if not row["is_active"]:
        delete_session(token)
        return None

    return {
        "id": row["user_id"],
        "username": row["username"],
        "email": row["email"],
        "is_active": True,
    }

def delete_session(token):
    with get_connection() as db:
        cur = db.execute(
            "DELETE FROM account_sessions WHERE token_hash=?",
            (_token_hash(token),)
        )
        return cur.rowcount == 1

def delete_expired_sessions():
    with get_connection() as db:
        cur = db.execute(
            "DELETE FROM account_sessions WHERE expires_at<=?",
            (_utc_now().isoformat(),)
        )
        return cur.rowcount


def get_user_by_id(user_id):
    with get_connection() as db:
        row = db.execute("""
            SELECT id,username,email,password_hash,is_active,created_at
            FROM users WHERE id=?
        """, (user_id,)).fetchone()
    return dict(row) if row else None


def save_account_credentials(user_id, username, password_hash):
    now = _utc_now().isoformat()

    with get_connection() as db:
        cur = db.execute("""
            UPDATE users
            SET username=?, password_hash=?, updated_at=?
            WHERE id=? AND is_active=1
        """, (username, password_hash, now, user_id))

        if cur.rowcount != 1:
            return None

        db.execute(
            "DELETE FROM account_sessions WHERE user_id=?",
            (user_id,),
        )

        row = db.execute("""
            SELECT id,username,email,is_active,created_at
            FROM users WHERE id=?
        """, (user_id,)).fetchone()

    return dict(row) if row else None
