from fastapi.testclient import TestClient
from app.main import app
from app.auth.dependencies import require_authenticated_user
from app.auth.store import initialize_auth

# TestClient is not used as a context manager in this test module,
# so initialize the disposable test database explicitly.
initialize_auth()
client = TestClient(app)


def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "online"
    assert "providers" in response.json()


def test_modules():
    response = client.get("/api/modules")
    assert response.status_code == 200
    assert len(response.json()["modules"]) == 5


def test_chat_without_provider(monkeypatch):
    monkeypatch.setitem(
        app.dependency_overrides,
        require_authenticated_user,
        lambda: {"id": 1, "username": "wednesday_ai", "email": "test@example.com"},
    )
    monkeypatch.setenv("AI_MODE", "hybrid")
    monkeypatch.setenv("LOCAL_AI_ENABLED", "false")
    monkeypatch.setenv("CLOUD_AI_ENABLED", "false")
    monkeypatch.delenv("LOCAL_AI_MODEL", raising=False)
    monkeypatch.delenv("CLOUD_AI_MODEL", raising=False)
    monkeypatch.delenv("CLOUD_AI_API_KEY", raising=False)

    response = client.post(
        "/api/ai/chat",
        json={"messages": [{"role": "user", "content": "Hello"}]},
    )
    assert response.status_code == 503
    assert "No AI provider" in response.json()["detail"]


def test_terminal_requires_auth():
    response = client.post(
        "/api/terminal/execute",
        json={"command": "help"},
    )
    assert response.status_code == 401


def test_terminal_help_with_auth(monkeypatch):
    monkeypatch.setitem(
        app.dependency_overrides,
        require_authenticated_user,
        lambda: {"id": 1, "username": "wednesday_ai", "email": "test@example.com"},
    )
    response = client.post(
        "/api/terminal/execute",
        json={"command": "help"},
    )
    assert response.status_code == 200
    assert "status" in response.json()["output"]
    app.dependency_overrides.pop(require_authenticated_user, None)


def test_terminal_rejects_unknown_command(monkeypatch):
    monkeypatch.setitem(
        app.dependency_overrides,
        require_authenticated_user,
        lambda: {"id": 1, "username": "wednesday_ai", "email": "test@example.com"},
    )
    response = client.post(
        "/api/terminal/execute",
        json={"command": "anything"},
    )
    assert response.status_code == 400
    app.dependency_overrides.pop(require_authenticated_user, None)


def test_gateway_verify_accepts_valid_session(monkeypatch):
    import app.routes.auth as auth_routes

    monkeypatch.setattr(
        auth_routes, "unsign_session_cookie",
        lambda cookie: "valid-token",
    )
    monkeypatch.setattr(
        auth_routes, "validate_session",
        lambda token: token == "valid-token",
    )

    response = client.get(
        "/api/auth/verify",
        cookies={"hellbot_session": "signed-cookie"},
    )
    assert response.status_code == 204


def test_gateway_verify_rejects_missing_cookie(monkeypatch):
    import app.routes.auth as auth_routes

    monkeypatch.setattr(
        auth_routes, "unsign_session_cookie",
        lambda cookie: None,
    )

    response = client.get("/api/auth/verify")
    assert response.status_code == 401


def test_gateway_verify_rejects_expired_or_revoked_session(monkeypatch):
    import app.routes.auth as auth_routes

    monkeypatch.setattr(
        auth_routes, "unsign_session_cookie",
        lambda cookie: "expired-token",
    )
    monkeypatch.setattr(
        auth_routes, "validate_session",
        lambda token: False,
    )

    response = client.get(
        "/api/auth/verify",
        cookies={"hellbot_session": "signed-cookie"},
    )
    assert response.status_code == 401


def test_voice_books_upload_and_read_txt(monkeypatch, tmp_path):
    import app.routes.books as books_routes
    monkeypatch.setattr(books_routes, "DATA_DIR", tmp_path / "books")
    monkeypatch.setitem(app.dependency_overrides, require_authenticated_user, lambda: {"id": 1, "username": "wednesday_ai", "email": "test@example.com"})
    response = client.post(
        "/api/books",
        files={"file": ("sample.txt", "This is a sufficiently long sample book passage. " * 5, "text/plain")},
    )
    assert response.status_code == 200
    book = response.json()["book"]
    assert book["format"] == "TXT"
    section = client.get(f"/api/books/{book['id']}/section")
    assert section.status_code == 200
    assert "sample book passage" in section.json()["text"]
    removed = client.delete(f"/api/books/{book['id']}")
    assert removed.status_code == 200
    assert client.get(f"/api/books/{book['id']}/section").status_code == 404
    app.dependency_overrides.pop(require_authenticated_user, None)



def test_voice_books_are_isolated_between_accounts(monkeypatch, tmp_path):
    import app.routes.books as books_routes

    monkeypatch.setattr(books_routes, "DATA_DIR", tmp_path / "books")

    user_a = {"id": 1, "username": "account_a", "email": "a@example.com"}
    user_b = {"id": 2, "username": "account_b", "email": "b@example.com"}

    monkeypatch.setitem(
        app.dependency_overrides, require_authenticated_user, lambda: user_a
    )
    uploaded = client.post(
        "/api/books",
        files={
            "file": (
                "private-a.txt",
                "This is account A's private book passage. " * 5,
                "text/plain",
            )
        },
    )
    assert uploaded.status_code == 200
    book_id = uploaded.json()["book"]["id"]

    # Account B must not see, read, or delete account A's book.
    monkeypatch.setitem(
        app.dependency_overrides, require_authenticated_user, lambda: user_b
    )
    listing_b = client.get("/api/books")
    assert listing_b.status_code == 200
    assert book_id not in listing_b.text

    section_b = client.get(f"/api/books/{book_id}/section")
    assert section_b.status_code == 404

    delete_b = client.delete(f"/api/books/{book_id}")
    assert delete_b.status_code == 404

    # The original owner must still be able to read and delete it.
    monkeypatch.setitem(
        app.dependency_overrides, require_authenticated_user, lambda: user_a
    )
    section_a = client.get(f"/api/books/{book_id}/section")
    assert section_a.status_code == 200
    assert "private book passage" in section_a.json()["text"]

    delete_a = client.delete(f"/api/books/{book_id}")
    assert delete_a.status_code == 200

def test_voice_books_reject_unsupported_file(monkeypatch):
    monkeypatch.setitem(app.dependency_overrides, require_authenticated_user, lambda: {"id": 1, "username": "wednesday_ai", "email": "test@example.com"})
    response = client.post(
        "/api/books",
        files={"file": ("payload.exe", b"not a book", "application/octet-stream")},
    )
    assert response.status_code == 415
    app.dependency_overrides.pop(require_authenticated_user, None)


def test_streaming_chat_emits_meta_delta_and_done(monkeypatch):
    import app.routes.ai as ai_routes

    monkeypatch.setitem(
        app.dependency_overrides,
        require_authenticated_user,
        lambda: {"id": 1, "username": "stream_test", "email": "stream@example.com"},
    )
    monkeypatch.setattr(ai_routes, "build_memory_context", lambda user_id, messages: None)

    async def fake_stream(messages, memory_context=None):
        yield {"provider": "local", "text": "Hello "}
        yield {"provider": "local", "text": "world."}

    monkeypatch.setattr(ai_routes, "generate_reply_stream", fake_stream)

    response = client.post(
        "/api/ai/chat/stream",
        json={"messages": [{"role": "user", "content": "Say hello"}]},
    )

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/event-stream")
    assert 'event: meta' in response.text
    assert '"provider": "local"' in response.text
    assert 'event: delta' in response.text
    assert '"text": "Hello "' in response.text
    assert '"text": "world."' in response.text
    assert 'event: done' in response.text
    assert '"reply": "Hello world."' in response.text


def test_streaming_chat_reports_interruption(monkeypatch):
    import app.routes.ai as ai_routes

    monkeypatch.setitem(
        app.dependency_overrides,
        require_authenticated_user,
        lambda: {"id": 1, "username": "stream_test", "email": "stream@example.com"},
    )
    monkeypatch.setattr(ai_routes, "build_memory_context", lambda user_id, messages: None)

    async def interrupted_stream(messages, memory_context=None):
        yield {"provider": "local", "text": "Partial answer"}
        raise RuntimeError("simulated provider interruption")

    monkeypatch.setattr(ai_routes, "generate_reply_stream", interrupted_stream)

    response = client.post(
        "/api/ai/chat/stream",
        json={"messages": [{"role": "user", "content": "Explain this"}]},
    )

    assert response.status_code == 200
    assert 'event: delta' in response.text
    assert 'Partial answer' in response.text
    assert 'event: error' in response.text
    assert 'event: done' not in response.text
    assert "simulated provider interruption" not in response.text


def test_streaming_chat_returns_service_unavailable_without_provider(monkeypatch):
    import app.routes.ai as ai_routes

    monkeypatch.setitem(
        app.dependency_overrides,
        require_authenticated_user,
        lambda: {"id": 1, "username": "stream_test", "email": "stream@example.com"},
    )
    monkeypatch.setattr(ai_routes, "build_memory_context", lambda user_id, messages: None)

    async def unavailable_stream(messages, memory_context=None):
        raise RuntimeError("No AI provider is configured")
        yield

    monkeypatch.setattr(ai_routes, "generate_reply_stream", unavailable_stream)

    response = client.post(
        "/api/ai/chat/stream",
        json={"messages": [{"role": "user", "content": "Hello"}]},
    )

    assert response.status_code == 503
    assert "No AI provider" in response.json()["detail"]

def test_voice_books_reading_state_and_bookmarks_are_isolated(monkeypatch, tmp_path):
    import app.routes.books as books_routes

    monkeypatch.setattr(books_routes, "DATA_DIR", tmp_path / "books")
    user_a = {"id": 101, "username": "reader_a", "email": "a@example.com"}
    user_b = {"id": 102, "username": "reader_b", "email": "b@example.com"}

    monkeypatch.setitem(
        app.dependency_overrides, require_authenticated_user, lambda: user_a
    )

    uploaded = client.post(
        "/api/books",
        files={"file": ("reading-test.txt", "A sufficiently long reading passage. " * 12, "text/plain")},
    )
    assert uploaded.status_code == 200
    book_id = uploaded.json()["book"]["id"]

    saved_progress = client.put(
        f"/api/books/{book_id}/progress",
        json={"offset": 75},
    )
    assert saved_progress.status_code == 200
    assert saved_progress.json()["progress_offset"] == 75

    created = client.post(
        f"/api/books/{book_id}/bookmarks",
        json={"offset": 100, "excerpt": "Important passage"},
    )
    assert created.status_code == 200
    bookmark = created.json()["bookmark"]
    bookmark_id = bookmark["id"]

    # State must survive a fresh read and appear in the library listing.
    state = client.get(f"/api/books/{book_id}/reading-state")
    assert state.status_code == 200
    assert state.json()["progress_offset"] == 75
    assert any(item["id"] == bookmark_id for item in state.json()["bookmarks"])

    listing = client.get("/api/books")
    listed_book = next(item for item in listing.json()["books"] if item["id"] == book_id)
    assert listed_book["progress_offset"] == 75
    assert listed_book["progress_percent"] > 0

    # Another account must not read or delete this book's state or bookmark.
    monkeypatch.setitem(
        app.dependency_overrides, require_authenticated_user, lambda: user_b
    )
    assert client.get(f"/api/books/{book_id}/reading-state").status_code == 404
    assert client.delete(
        f"/api/books/{book_id}/bookmarks/{bookmark_id}"
    ).status_code == 404

    # The owner can delete the bookmark without losing reading progress.
    monkeypatch.setitem(
        app.dependency_overrides, require_authenticated_user, lambda: user_a
    )
    removed = client.delete(
        f"/api/books/{book_id}/bookmarks/{bookmark_id}"
    )
    assert removed.status_code == 200
    assert removed.json()["deleted"] is True

    final_state = client.get(f"/api/books/{book_id}/reading-state").json()
    assert final_state["progress_offset"] == 75
    assert all(item["id"] != bookmark_id for item in final_state["bookmarks"])


def test_voice_books_reject_progress_and_bookmarks_outside_book(monkeypatch, tmp_path):
    import app.routes.books as books_routes

    monkeypatch.setattr(books_routes, "DATA_DIR", tmp_path / "books")
    monkeypatch.setitem(
        app.dependency_overrides,
        require_authenticated_user,
        lambda: {"id": 103, "username": "reader_c", "email": "c@example.com"},
    )

    uploaded = client.post(
        "/api/books",
        files={"file": ("bounds-test.txt", "A sufficiently long passage for bounds testing. " * 5, "text/plain")},
    )
    assert uploaded.status_code == 200
    book_id = uploaded.json()["book"]["id"]
    length = uploaded.json()["book"]["characters"]

    progress = client.put(
        f"/api/books/{book_id}/progress",
        json={"offset": length + 1},
    )
    assert progress.status_code == 422

    bookmark = client.post(
        f"/api/books/{book_id}/bookmarks",
        json={"offset": length, "excerpt": "Outside the book"},
    )
    assert bookmark.status_code == 422
