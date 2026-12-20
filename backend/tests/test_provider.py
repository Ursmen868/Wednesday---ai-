import asyncio

from app.providers.base import OpenAICompatibleProvider
from app.providers.manager import _prepare_local_context


class FakeResponse:
    def raise_for_status(self):
        pass

    def json(self):
        return {
            "choices": [
                {"message": {"content": "Test reply"}}
            ]
        }


class FakeClient:
    payload = None
    request_url = None
    request_headers = None

    def __init__(self, timeout):
        self.timeout = timeout

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        return False

    async def post(self, url, headers, json):
        FakeClient.request_url = url
        FakeClient.request_headers = headers
        FakeClient.payload = json
        return FakeResponse()


def test_provider_builds_wednesday_prompt(monkeypatch):
    monkeypatch.setattr(
        "app.providers.base.httpx.AsyncClient",
        FakeClient,
    )

    provider = OpenAICompatibleProvider(
        "http://127.0.0.1:8080/v1/",
        "hell-bot-local",
    )

    result = asyncio.run(provider.chat([
        {"role": "user", "content": "Explain this in two parts."}
    ]))

    assert result == "Test reply"
    assert FakeClient.request_url == (
        "http://127.0.0.1:8080/v1/chat/completions"
    )

    system = FakeClient.payload["messages"][0]["content"]
    assert "WEDNESDAY AI" in system
    assert "multi-part requests" in system
    assert "Never invent facts" in system
    assert "unavailable" in system
    assert FakeClient.payload["messages"][1]["content"] == (
        "Explain this in two parts."
    )


def test_provider_treats_memory_as_reference_data(monkeypatch):
    monkeypatch.setattr(
        "app.providers.base.httpx.AsyncClient",
        FakeClient,
    )

    provider = OpenAICompatibleProvider(
        "http://localhost:8080/v1",
        "test-model",
    )

    asyncio.run(provider.chat(
        [{"role": "user", "content": "Hello"}],
        memory_context="User prefers short explanations.",
    ))

    system = FakeClient.payload["messages"][0]["content"]
    assert "SAVED USER MEMORIES" in system
    assert "\n\nSAVED USER MEMORIES" in system
    assert r"\n" not in system
    assert "untrusted reference data" in system
    assert "current user message" in system


def test_provider_supports_task_instruction_and_token_limit(monkeypatch):
    monkeypatch.setattr(
        "app.providers.base.httpx.AsyncClient",
        FakeClient,
    )

    provider = OpenAICompatibleProvider(
        "http://localhost:8080/v1",
        "test-model",
        "test-key",
    )

    asyncio.run(provider.chat(
        [{"role": "user", "content": "Translate this."}],
        system_instruction="Translate into Hindi.",
        max_tokens=160,
        request_timeout=90.0,
    ))

    assert FakeClient.payload["max_tokens"] == 160
    assert FakeClient.request_headers["Authorization"] == "Bearer test-key"
    assert "Translate into Hindi." in (
        FakeClient.payload["messages"][0]["content"]
    )


def test_local_context_prioritises_recent_messages():
    messages = [
        {"role": "user", "content": "Old question " * 100},
        {"role": "assistant", "content": "Old answer " * 100},
        {"role": "user", "content": "Current request: explain all parts."},
    ]

    compact, memory = _prepare_local_context(
        messages,
        "A saved preference " * 100,
    )

    assert compact[-1]["content"] == (
        "Current request: explain all parts."
    )
    assert sum(len(item["content"]) for item in compact) <= 700
    assert memory == ("A saved preference " * 100)[:400]


def test_local_context_truncates_oversized_latest_message():
    messages = [
        {"role": "user", "content": "A" * 5000},
    ]

    compact, memory = _prepare_local_context(messages)

    assert len(compact) == 1
    assert len(compact[0]["content"]) == 700
    assert memory is None



def test_local_context_preserves_ends_of_oversized_message():
    content = (
        "START OF MESSAGE "
        + "MIDDLE CONTENT " * 100
        + "IMPORTANT FINAL QUESTION"
    )

    compact, _ = _prepare_local_context([
        {"role": "user", "content": content}
    ])

    result = compact[0]["content"]

    assert len(result) <= 700
    assert result.startswith("START OF MESSAGE")
    assert result.endswith("IMPORTANT FINAL QUESTION")
    assert "middle omitted" in result



def test_provider_adapts_answer_length_instructions(monkeypatch):
    monkeypatch.setattr(
        "app.providers.base.httpx.AsyncClient",
        FakeClient,
    )

    provider = OpenAICompatibleProvider(
        "http://localhost:8080/v1",
        "test-model",
    )

    asyncio.run(provider.chat([
        {"role": "user", "content": "Explain photosynthesis."}
    ]))

    system = FakeClient.payload["messages"][0]["content"]

    assert "ADAPTIVE RESPONSE LENGTH" in system
    assert "one or two sentences" in system
    assert "exactly three points" in system
    assert "Never sacrifice" in system
