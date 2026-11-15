import httpx

from app.core.config import settings


class LLMUnavailableError(Exception):
    """Raised when the local Ollama server can't be reached or errors out.
    Callers must handle this and fall back to a template response — the
    chatbot must keep working (in a reduced form) even with no LLM running,
    per the 'AI model unavailable' error-handling requirement."""


async def generate_reply(system_prompt: str, user_prompt: str) -> str:
    """
    Sends a single-turn chat completion request to the local Ollama server.
    Raises LLMUnavailableError on any connection/timeout/HTTP error so the
    caller can fall back to a deterministic template — this function never
    invents data itself, it only phrases what it's given in user_prompt.
    """
    payload = {
        "model": settings.ollama_model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "stream": False,
    }

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            response = await client.post(
                f"{settings.ollama_base_url}/api/chat", json=payload
            )
            response.raise_for_status()
            data = response.json()
            return data["message"]["content"].strip()
    except (httpx.HTTPError, KeyError, ValueError) as exc:
        raise LLMUnavailableError(str(exc)) from exc
