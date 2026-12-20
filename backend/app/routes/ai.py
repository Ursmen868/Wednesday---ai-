import json
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from ..auth.dependencies import require_authenticated_user
from pydantic import BaseModel, Field
from typing import Literal

from ..providers.manager import (
    generate_reply,
    generate_reply_stream,
    generate_local_tool_reply,
)
from ..memory.store import initialize, retrieve_memories
from ..conversations.store import get_conversation, save_exchange

router = APIRouter(
    dependencies=[Depends(require_authenticated_user)],
    prefix="/api/ai",
    tags=["AI"],
)


class Message(BaseModel):
    role: str
    content: str = Field(min_length=1, max_length=12000)


class ChatRequest(BaseModel):
    messages: list[Message] = Field(min_length=1, max_length=30)
    conversation_id: int | None = None


def build_memory_context(user_id, messages):
    initialize()

    latest_query = next(
        (
            message["content"]
            for message in reversed(messages)
            if message["role"] == "user"
        ),
        "",
    )

    memories = retrieve_memories(
        user_id,
        latest_query,
        limit=10,
        max_chars=12000,
    )

    entries = ["- " + memory["content"] for memory in memories]
    return "\n".join(entries) if entries else None


@router.post("/chat")
async def chat(request: ChatRequest,
               user: dict = Depends(require_authenticated_user)):
    allowed_roles = {"user", "assistant"}
    if any(message.role not in allowed_roles for message in request.messages):
        raise HTTPException(status_code=422, detail="Invalid message role")

    messages = [
        {"role": message.role, "content": message.content}
        for message in request.messages
    ]

    try:
        if request.conversation_id is not None:
            if request.conversation_id < 1:
                raise HTTPException(status_code=422, detail="Invalid conversation ID")
            if get_conversation(user["id"], request.conversation_id) is None:
                raise HTTPException(status_code=404, detail="Conversation not found")

        memory_context = build_memory_context(user["id"], messages)
        result = await generate_reply(messages, memory_context=memory_context)

        if request.conversation_id is not None:
            latest_user_message = next(
                (message.content for message in reversed(request.messages)
                 if message.role == "user"),
                None,
            )
            if latest_user_message is not None:
                saved = save_exchange(
                    user["id"],
                    request.conversation_id,
                    latest_user_message,
                    result["reply"],
                    result.get("provider"),
                )
                if not saved:
                    raise HTTPException(status_code=404, detail="Conversation not found")
        return result

    except RuntimeError as exc:
        if str(exc) == "No AI provider is configured":
            raise HTTPException(status_code=503, detail="No AI provider is configured yet")
        raise HTTPException(
            status_code=502,
            detail="Configured AI providers could not complete the request",
        )



@router.post("/chat/stream")
async def chat_stream(
    request: ChatRequest,
    user: dict = Depends(require_authenticated_user),
):
    allowed_roles = {"user", "assistant"}

    if any(message.role not in allowed_roles for message in request.messages):
        raise HTTPException(status_code=422, detail="Invalid message role")

    messages = [
        {"role": message.role, "content": message.content}
        for message in request.messages
    ]

    if request.conversation_id is not None:
        if request.conversation_id < 1:
            raise HTTPException(status_code=422, detail="Invalid conversation ID")

        if get_conversation(user["id"], request.conversation_id) is None:
            raise HTTPException(status_code=404, detail="Conversation not found")

    memory_context = build_memory_context(user["id"], messages)
    stream = generate_reply_stream(messages, memory_context=memory_context)

    # Prime the stream before sending HTTP headers. This preserves normal
    # HTTP error statuses and allows provider fallback before the first token.
    try:
        first_chunk = await anext(stream)
    except RuntimeError as exc:
        if str(exc) == "No AI provider is configured":
            raise HTTPException(
                status_code=503,
                detail="No AI provider is configured yet",
            )
        raise HTTPException(
            status_code=502,
            detail="Configured AI providers could not complete the request",
        )
    except StopAsyncIteration:
        raise HTTPException(
            status_code=502,
            detail="Configured AI providers returned an empty response",
        )

    async def event_stream():
        provider = first_chunk["provider"]
        reply_parts = []

        def send_event(name, payload):
            return (
                f"event: {name}\n"
                f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"
            )

        try:
            yield send_event("meta", {"provider": provider})

            reply_parts.append(first_chunk["text"])
            yield send_event("delta", {"text": first_chunk["text"]})

            async for chunk in stream:
                reply_parts.append(chunk["text"])
                yield send_event("delta", {"text": chunk["text"]})

            reply = "".join(reply_parts)
            if not reply:
                raise RuntimeError("The provider returned an empty response")

            if request.conversation_id is not None:
                latest_user_message = next(
                    (
                        message.content
                        for message in reversed(request.messages)
                        if message.role == "user"
                    ),
                    None,
                )

                if latest_user_message is not None:
                    saved = save_exchange(
                        user["id"],
                        request.conversation_id,
                        latest_user_message,
                        reply,
                        provider,
                    )
                    if not saved:
                        raise RuntimeError("Conversation could not be saved")

            yield send_event(
                "done",
                {"reply": reply, "provider": provider},
            )

        except Exception:
            # Do not expose raw provider errors or credentials.
            yield send_event(
                "error",
                {"detail": "The AI response was interrupted. Please try again."},
            )

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "X-Accel-Buffering": "no",
        },
    )


class ToolRequest(BaseModel):
    tool: Literal["analyzer", "translator", "code", "writing"]
    text: str = Field(min_length=1, max_length=3000)
    task: Literal["summarize", "explain", "extract", "review", "draft", "improve"] | None = None
    target_language: str | None = Field(default=None, min_length=2, max_length=60)


TOOL_INSTRUCTIONS = {
    "analyzer": (
        "Analyze the user's supplied text. Follow the requested task: "
        "summarize, explain, or extract key points. If no task is specified, "
        "provide a concise summary. Preserve important facts and do not invent information."
    ),
    "translator": (
        "You are a careful professional translator. Translate ALL of the "
        "user's source text into the exact target language specified below. "
        "Use the target language's natural grammar, vocabulary, and writing "
        "system. Preserve the complete original meaning, facts, names, and "
        "tone. Do not summarize, paraphrase away details, add information, "
        "or leave source-language sentences untranslated. Return ONLY the "
        "completed translation in the target language. Before responding, "
        "check that the output is genuinely in the requested language."
    ),
    "code": (
        "Act as a code learning and review assistant. Explain the supplied "
        "code or review it for likely bugs, readability, and maintainability. "
        "Do not claim that code was executed or tested."
    ),
    "writing": (
        "Help with the supplied writing. Draft or improve it according to "
        "the requested task. Preserve the intended meaning and use clear, natural language."
    ),
}


@router.post("/tools")
async def run_tool(request: ToolRequest):
    if request.tool == "translator" and not request.target_language:
        raise HTTPException(status_code=422, detail="A target language is required for translation")
    if request.tool == "analyzer" and request.task not in {None, "summarize", "explain", "extract"}:
        raise HTTPException(status_code=422, detail="Invalid analyzer task")
    if request.tool == "code" and request.task not in {None, "explain", "review"}:
        raise HTTPException(status_code=422, detail="Invalid code task")
    if request.tool == "writing" and request.task not in {None, "draft", "improve"}:
        raise HTTPException(status_code=422, detail="Invalid writing task")

    instruction = TOOL_INSTRUCTIONS[request.tool]
    if request.task:
        instruction += "\nRequested task: " + request.task
    if request.tool == "translator":
        instruction += "\nTarget language: " + request.target_language

    try:
        result = await generate_local_tool_reply(
            [{"role": "user", "content": request.text}],
            instruction,
            max_tokens=160 if request.tool == "code" else None,
            timeout=90.0 if request.tool == "code" else 45.0,
        )
        return {"tool": request.tool, **result}
    except RuntimeError as exc:
        if str(exc) == "Local AI provider is not configured":
            raise HTTPException(status_code=503, detail="Local AI provider is not configured")
        raise HTTPException(status_code=502, detail="Local AI provider could not complete the request")
