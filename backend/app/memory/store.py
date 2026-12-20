import os
import sqlite3
from pathlib import Path

DEFAULT_DB_PATH = Path(__file__).resolve().parents[3] / "data" / "memory.db"
DB_PATH = Path(
    os.getenv("HELL_BOT_MEMORY_DB", "").strip() or str(DEFAULT_DB_PATH)
).expanduser()


def get_connection():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def initialize():
    with get_connection() as connection:
        columns = {
            row["name"] for row in
            connection.execute("PRAGMA table_info(memories)").fetchall()
        }

        if not columns:
            connection.execute("""
                CREATE TABLE memories (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL
                        REFERENCES users(id) ON DELETE CASCADE,
                    content TEXT NOT NULL,
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(user_id, content)
                )
            """)
            return

        if "user_id" not in columns:
            raise RuntimeError(
                "Legacy memories schema detected. "
                "Run the explicit account migration before using memory routes."
            )


def save_memory(user_id: int, content: str):
    content = content.strip()
    if not content:
        raise ValueError("Memory cannot be empty")
    if len(content) > 2000:
        raise ValueError("Memory exceeds 2000 characters")

    with get_connection() as connection:
        cursor = connection.execute("""
            INSERT OR IGNORE INTO memories (user_id, content)
            VALUES (?, ?)
        """, (user_id, content))

        row = connection.execute("""
            SELECT id, user_id, content, created_at
            FROM memories
            WHERE user_id = ? AND content = ?
        """, (user_id, content)).fetchone()

        return {
            "id": row["id"],
            "user_id": row["user_id"],
            "content": row["content"],
            "created_at": row["created_at"],
            "created": cursor.rowcount == 1,
        }


def list_memories(user_id: int):
    with get_connection() as connection:
        rows = connection.execute("""
            SELECT id, content, created_at
            FROM memories
            WHERE user_id = ?
            ORDER BY id DESC
        """, (user_id,)).fetchall()
        return [dict(row) for row in rows]


def delete_memory(user_id: int, memory_id: int):
    with get_connection() as connection:
        cursor = connection.execute("""
            DELETE FROM memories WHERE id = ? AND user_id = ?
        """, (memory_id, user_id))
        return cursor.rowcount == 1



def _memory_terms(text):
    """Extract useful lowercase terms without external NLP dependencies."""
    import re

    ignored = {
        "a", "an", "and", "are", "as", "at", "be", "been", "being",
        "but", "by", "can", "could", "did", "do", "does", "for",
        "from", "had", "has", "have", "how", "i", "if", "in", "into",
        "is", "it", "its", "me", "my", "of", "on", "or", "our",
        "please", "should", "so", "that", "the", "their", "them",
        "there", "this", "to", "us", "was", "we", "were", "what",
        "when", "where", "which", "who", "why", "will", "with",
        "would", "you", "your",
    }

    return {
        term for term in re.findall(r"[a-z0-9_]+", text.lower())
        if len(term) > 1 and term not in ignored
    }


def retrieve_memories(user_id: int, query: str, limit: int = 10,
                      max_chars: int = 12000):
    """
    Return this account's most relevant memories.

    Ranking is lexical and deterministic. Recent memories break ties.
    """
    if limit < 1 or max_chars < 1:
        return []

    query = str(query or "").strip()
    query_terms = _memory_terms(query)
    memories = list_memories(user_id)

    if not query_terms:
        ranked = memories
    else:
        scored = []

        for memory in memories:
            content = memory["content"]
            memory_terms = _memory_terms(content)
            overlap = query_terms & memory_terms

            score = len(overlap)

            if query and query.casefold() in content.casefold():
                score += 3

            if score > 0:
                scored.append((score, memory["id"], memory))

        scored.sort(key=lambda item: (item[0], item[1]), reverse=True)
        ranked = [item[2] for item in scored]

    selected = []
    used_chars = 0

    for memory in ranked:
        entry_length = len(memory["content"]) + 2

        if len(selected) >= limit:
            break

        if used_chars + entry_length > max_chars:
            continue

        selected.append(memory)
        used_chars += entry_length

    return selected
