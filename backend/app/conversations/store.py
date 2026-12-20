from ..memory.store import get_connection


def initialize():
    with get_connection() as connection:
        columns = {
            row["name"] for row in
            connection.execute("PRAGMA table_info(conversations)").fetchall()
        }

        if not columns:
            connection.execute("""
                CREATE TABLE conversations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL
                        REFERENCES users(id) ON DELETE CASCADE,
                    title TEXT NOT NULL DEFAULT 'New conversation',
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
            """)
        elif "user_id" not in columns:
            raise RuntimeError(
                "Legacy conversations schema detected. "
                "Run the explicit account migration before using conversations."
            )

        connection.execute("""
            CREATE TABLE IF NOT EXISTS conversation_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                conversation_id INTEGER NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
                content TEXT NOT NULL,
                provider TEXT,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(conversation_id)
                    REFERENCES conversations(id) ON DELETE CASCADE
            )
        """)


def create_conversation(user_id, title="New conversation"):
    initialize()
    with get_connection() as connection:
        cursor = connection.execute("""
            INSERT INTO conversations (user_id, title) VALUES (?, ?)
        """, (user_id, title[:100]))
        row = connection.execute("""
            SELECT * FROM conversations WHERE id = ? AND user_id = ?
        """, (cursor.lastrowid, user_id)).fetchone()
        return dict(row)


def list_conversations(user_id):
    initialize()
    with get_connection() as connection:
        rows = connection.execute("""
            SELECT c.id, c.title, c.created_at, c.updated_at,
                   COUNT(m.id) AS message_count
            FROM conversations c
            LEFT JOIN conversation_messages m ON m.conversation_id = c.id
            WHERE c.user_id = ?
            GROUP BY c.id
            ORDER BY c.updated_at DESC, c.id DESC
        """, (user_id,)).fetchall()
        return [dict(row) for row in rows]


def get_conversation(user_id, conversation_id):
    initialize()
    with get_connection() as connection:
        conversation = connection.execute("""
            SELECT * FROM conversations WHERE id = ? AND user_id = ?
        """, (conversation_id, user_id)).fetchone()
        if conversation is None:
            return None

        messages = connection.execute("""
            SELECT id, role, content, provider, created_at
            FROM conversation_messages
            WHERE conversation_id = ?
            ORDER BY id ASC
        """, (conversation_id,)).fetchall()

        result = dict(conversation)
        result["messages"] = [dict(row) for row in messages]
        return result


def save_exchange(user_id, conversation_id, user_content,
                  assistant_content, provider):
    with get_connection() as connection:
        exists = connection.execute("""
            SELECT id FROM conversations WHERE id = ? AND user_id = ?
        """, (conversation_id, user_id)).fetchone()
        if exists is None:
            return False

        connection.execute("""
            INSERT INTO conversation_messages (conversation_id, role, content)
            VALUES (?, 'user', ?)
        """, (conversation_id, user_content))
        connection.execute("""
            INSERT INTO conversation_messages
                (conversation_id, role, content, provider)
            VALUES (?, 'assistant', ?, ?)
        """, (conversation_id, assistant_content, provider))
        connection.execute("""
            UPDATE conversations SET updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND user_id = ?
        """, (conversation_id, user_id))

        count = connection.execute("""
            SELECT COUNT(*) FROM conversation_messages
            WHERE conversation_id = ?
        """, (conversation_id,)).fetchone()[0]

        if count == 2:
            title = user_content.strip().replace("\n", " ")[:60]
            connection.execute("""
                UPDATE conversations SET title = ?
                WHERE id = ? AND user_id = ?
            """, (title or "New conversation", conversation_id, user_id))
        return True


def delete_conversation(user_id, conversation_id):
    with get_connection() as connection:
        cursor = connection.execute("""
            DELETE FROM conversations WHERE id = ? AND user_id = ?
        """, (conversation_id, user_id))
        return cursor.rowcount == 1
