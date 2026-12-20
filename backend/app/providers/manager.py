from .local import LocalProvider
from .cloud import CloudProvider
from ..config import get_settings


def _prepare_local_context(messages, memory_context=None):
    """Balance recent conversation and relevant memory for local AI."""
    message_budget = 700
    memory_budget = 400
    selected = []

    omission_marker = "\n[...middle omitted...]\n"

    def fit_message(content, budget):
        if len(content) <= budget:
            return content

        available = budget - len(omission_marker)
        if available <= 0:
            return content[-budget:]

        head_size = (available + 1) // 2
        tail_size = available - head_size

        return (
            content[:head_size]
            + omission_marker
            + (content[-tail_size:] if tail_size else "")
        )

    # Newest messages have priority.
    for message in reversed(messages):
        if message_budget <= 0:
            break

        content = str(message.get("content", ""))
        if not content:
            continue

        kept = fit_message(content, message_budget)

        selected.append({
            "role": message["role"],
            "content": kept,
        })
        message_budget -= len(kept)

    selected.reverse()

    # Memories are already ranked by relevance.
    compact_memory = (
        memory_context[:memory_budget]
        if memory_context else None
    )

    return selected, compact_memory


def provider_status():
    settings = get_settings()

    return {
        "mode": settings.ai_mode,
        "local": {
            "enabled": settings.local_enabled,
            "configured": settings.local_configured,
            "status": (
                "configured" if settings.local_configured
                else "not_configured"
            ),
        },
        "cloud": {
            "enabled": settings.cloud_enabled,
            "configured": settings.cloud_configured,
            "status": (
                "configured" if settings.cloud_configured
                else "not_configured"
            ),
        },
    }


def get_provider_chain():
    settings = get_settings()
    providers = []

    if settings.ai_mode in {"local", "hybrid"}:
        if settings.local_configured:
            providers.append(
                LocalProvider(
                    settings.local_base_url,
                    settings.local_model,
                )
            )

    if settings.ai_mode in {"cloud", "hybrid"}:
        if settings.cloud_configured:
            providers.append(
                CloudProvider(
                    settings.cloud_base_url,
                    settings.cloud_model,
                    settings.cloud_api_key,
                )
            )

    return providers


async def generate_reply(messages, memory_context=None):
    providers = get_provider_chain()

    if not providers:
        raise RuntimeError("No AI provider is configured")

    errors = []

    for provider in providers:
        try:
            provider_messages = messages
            provider_memory = memory_context

            if provider.name == "local":
                provider_messages, provider_memory = _prepare_local_context(
                    messages, memory_context
                )

            reply = await provider.chat(
                provider_messages,
                memory_context=provider_memory,
            )
            return {
                "reply": reply,
                "provider": provider.name,
            }
        except Exception as exc:
            # Do not expose credentials or raw provider errors.
            errors.append(provider.name)

    raise RuntimeError(
        "All configured AI providers failed: " + ", ".join(errors)
    )


async def generate_local_tool_reply(messages, system_instruction, max_tokens=None, timeout=45.0):
    """Run an AI utility through the local provider only."""
    settings = get_settings()

    if not settings.local_configured:
        raise RuntimeError("Local AI provider is not configured")

    provider = LocalProvider(
        settings.local_base_url,
        settings.local_model,
    )

    try:
        reply = await provider.chat(
            messages,
            system_instruction=system_instruction,
            max_tokens=max_tokens,
            request_timeout=timeout,
        )
    except Exception:
        # Do not expose internal provider errors or configuration details.
        raise RuntimeError("Local AI provider failed") from None

    return {
        "reply": reply,
        "provider": "local",
    }



async def generate_reply_stream(messages, memory_context=None):
    """Yield provider-tagged text chunks.

    Provider fallback is allowed until the first non-empty chunk.
    After text has been sent, errors are propagated instead of silently
    switching providers and mixing two incomplete answers.
    """
    providers = get_provider_chain()

    if not providers:
        raise RuntimeError("No AI provider is configured")

    errors = []

    for provider in providers:
        provider_messages = messages
        provider_memory = memory_context

        if provider.name == "local":
            provider_messages, provider_memory = _prepare_local_context(
                messages, memory_context
            )

        stream = provider.stream_chat(
            provider_messages,
            memory_context=provider_memory,
        )

        try:
            first_chunk = await anext(stream)

            if not isinstance(first_chunk, str) or not first_chunk:
                raise RuntimeError("Provider returned an empty response")

        except Exception:
            errors.append(provider.name)
            continue

        # The first chunk marks the point after which fallback is unsafe.
        yield {
            "provider": provider.name,
            "text": first_chunk,
        }

        async for chunk in stream:
            if isinstance(chunk, str) and chunk:
                yield {
                    "provider": provider.name,
                    "text": chunk,
                }

        return

    raise RuntimeError(
        "All configured AI providers failed: " + ", ".join(errors)
    )
