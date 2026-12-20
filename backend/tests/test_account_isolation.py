import uuid

import pytest

from app.auth.service import register_user
from app.auth.store import get_connection, initialize_auth
from app.memory import store as memory_store
from app.conversations import store as conversation_store


@pytest.fixture
def two_accounts():
    initialize_auth()
    suffix = uuid.uuid4().hex[:12]

    register_user(
        f"isol_a_{suffix}",
        f"isol_a_{suffix}@example.test",
        "Test-Account-Password-A-123!",
    )
    register_user(
        f"isol_b_{suffix}",
        f"isol_b_{suffix}@example.test",
        "Test-Account-Password-B-123!",
    )

    with get_connection() as db:
        account_a = db.execute(
            "SELECT id FROM users WHERE username = ?",
            (f"isol_a_{suffix}",),
        ).fetchone()["id"]
        account_b = db.execute(
            "SELECT id FROM users WHERE username = ?",
            (f"isol_b_{suffix}",),
        ).fetchone()["id"]

    try:
        yield account_a, account_b
    finally:
        with get_connection() as db:
            db.execute(
                "DELETE FROM users WHERE id IN (?, ?)",
                (account_a, account_b),
            )


def test_memory_isolation(two_accounts):
    account_a, account_b = two_accounts
    memory_store.initialize()

    saved = memory_store.save_memory(account_a, "private account A memory")
    memory_id = saved["id"]

    assert memory_store.list_memories(account_a)
    assert memory_store.list_memories(account_b) == []
    assert memory_store.delete_memory(account_b, memory_id) is False
    assert memory_store.list_memories(account_a)


def test_conversation_isolation(two_accounts):
    account_a, account_b = two_accounts
    conversation_store.initialize()

    conversation = conversation_store.create_conversation(
        account_a, "Private account A conversation"
    )
    conversation_id = conversation["id"]

    assert conversation_store.save_exchange(
        account_a,
        conversation_id,
        "A's private question",
        "A's private answer",
        "test",
    ) is True

    assert conversation_store.list_conversations(account_b) == []
    assert conversation_store.get_conversation(
        account_b, conversation_id
    ) is None

    assert conversation_store.save_exchange(
        account_b,
        conversation_id,
        "Unauthorized question",
        "Unauthorized answer",
        "test",
    ) is False

    assert conversation_store.delete_conversation(
        account_b, conversation_id
    ) is False

    owned = conversation_store.get_conversation(
        account_a, conversation_id
    )
    assert owned is not None
    assert len(owned["messages"]) == 2
    assert owned["messages"][0]["content"] == "A's private question"



def test_memory_retrieval_prioritizes_relevant_results(two_accounts):
    account_a, _ = two_accounts
    memory_store.initialize()

    memory_store.save_memory(
        account_a,
        "The user's Android project is named WEDNESDAY AI."
    )
    memory_store.save_memory(
        account_a,
        "The user prefers a dark terminal theme."
    )

    results = memory_store.retrieve_memories(
        account_a,
        "What is the name of my Android project?",
        limit=10,
        max_chars=12000,
    )

    assert results
    assert "WEDNESDAY AI" in results[0]["content"]


def test_memory_retrieval_respects_account_isolation(two_accounts):
    account_a, account_b = two_accounts
    memory_store.initialize()

    memory_store.save_memory(
        account_a,
        "Private Android project name is WEDNESDAY AI."
    )
    memory_store.save_memory(
        account_b,
        "Private Android project name is OTHER PROJECT."
    )

    results = memory_store.retrieve_memories(
        account_b,
        "Android project name",
    )

    assert results
    assert all(
        "WEDNESDAY AI" not in item["content"]
        for item in results
    )
    assert any(
        "OTHER PROJECT" in item["content"]
        for item in results
    )


def test_memory_retrieval_respects_limits(two_accounts):
    account_a, _ = two_accounts
    memory_store.initialize()

    memory_store.save_memory(account_a, "First memory entry.")
    memory_store.save_memory(account_a, "Second memory entry.")
    memory_store.save_memory(account_a, "Third memory entry.")

    limited = memory_store.retrieve_memories(
        account_a,
        "",
        limit=2,
        max_chars=12000,
    )

    assert len(limited) == 2

    character_limited = memory_store.retrieve_memories(
        account_a,
        "",
        limit=10,
        max_chars=1,
    )

    assert character_limited == []


def test_memory_retrieval_empty_query_uses_recent_memories(two_accounts):
    account_a, _ = two_accounts
    memory_store.initialize()

    older = memory_store.save_memory(account_a, "Older memory.")
    newer = memory_store.save_memory(account_a, "Newer memory.")

    results = memory_store.retrieve_memories(
        account_a,
        "",
        limit=10,
        max_chars=12000,
    )

    assert results
    assert results[0]["id"] == newer["id"]
    assert results[-1]["id"] == older["id"]
