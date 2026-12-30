from __future__ import annotations

import json
import threading
from typing import Any

import httpx

from app import config

_CACHE_LOCK = threading.Lock()
_CACHE: dict[tuple[str, str, str], dict[str, Any]] = {}


def clear_cache() -> None:
    with _CACHE_LOCK:
        _CACHE.clear()


def _extract_json_text(payload: dict[str, Any]) -> str | None:
    candidates = payload.get("candidates")
    if not isinstance(candidates, list) or not candidates:
        return None
    content = candidates[0].get("content") if isinstance(candidates[0], dict) else None
    parts = content.get("parts") if isinstance(content, dict) else None
    if not isinstance(parts, list) or not parts:
        return None
    texts = [part.get("text", "") for part in parts if isinstance(part, dict) and isinstance(part.get("text"), str)]
    joined = "".join(texts).strip()
    return joined or None


def generate_json(
    *,
    purpose: str,
    cache_key: str,
    system_prompt: str,
    user_input: str,
    response_schema: dict[str, Any],
    api_key: str | None = None,
    model: str | None = None,
    http_client: httpx.Client | None = None,
) -> dict[str, Any] | None:
    """Call Gemini generateContent expecting JSON output.

    Returns parsed JSON dict on success, or None when no key is configured,
    the request times out / errors, or the response is malformed.
    Never logs the API key or user input text.
    """
    resolved_key = (config.GEMINI_API_KEY if api_key is None else api_key).strip()
    resolved_model = (config.GEMINI_MODEL if model is None else model).strip() or "gemini-3.8-flash"
    if not resolved_key:
        return None

    full_cache_key = (purpose, resolved_model, cache_key)
    with _CACHE_LOCK:
        cached = _CACHE.get(full_cache_key)
        if cached is not None:
            return cached

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{resolved_model}:generateContent"
    headers = {
        "x-goog-api-key": resolved_key,
        "Content-Type": "application/json",
    }
    body = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"parts": [{"text": user_input}]}],
        "generationConfig": {
            "responseFormat": {
                "text": {
                    "mimeType": "APPLICATION_JSON",
                    "schema": response_schema,
                }
            }
        },
    }

    try:
        if http_client is not None:
            resp = http_client.post(url, headers=headers, json=body, timeout=config.GEMINI_TIMEOUT_SEC)
        else:
            with httpx.Client(timeout=config.GEMINI_TIMEOUT_SEC) as client:
                resp = client.post(url, headers=headers, json=body)
        if resp.status_code != 200:
            return None
        data = resp.json()
        json_text = _extract_json_text(data)
        if not json_text:
            return None
        parsed = json.loads(json_text)
        if not isinstance(parsed, dict):
            return None
    except Exception:
        return None

    with _CACHE_LOCK:
        _CACHE[full_cache_key] = parsed
    return parsed
