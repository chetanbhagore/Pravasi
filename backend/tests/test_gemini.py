import json

import httpx

from app import gemini


def test_no_api_key_returns_none_without_network():
    gemini.clear_cache()
    result = gemini.generate_json(
        purpose="parse",
        cache_key="k1",
        system_prompt="sys",
        user_input="hi",
        response_schema={"type": "object"},
        api_key="",
    )
    assert result is None


def test_caches_successful_response_and_sends_key_in_header():
    gemini.clear_cache()
    calls = {"count": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["count"] += 1
        assert request.headers.get("x-goog-api-key") == "test-key"
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "content": {
                            "parts": [{"text": json.dumps({"ok": True})}]
                        }
                    }
                ]
            },
        )

    transport = httpx.MockTransport(handler)
    with httpx.Client(transport=transport) as client:
        r1 = gemini.generate_json(
            purpose="parse",
            cache_key="same-input",
            system_prompt="sys",
            user_input="hello",
            response_schema={"type": "object"},
            api_key="test-key",
            model="gemini-3.8-flash",
            http_client=client,
        )
        r2 = gemini.generate_json(
            purpose="parse",
            cache_key="same-input",
            system_prompt="sys",
            user_input="hello",
            response_schema={"type": "object"},
            api_key="test-key",
            model="gemini-3.8-flash",
            http_client=client,
        )

    assert r1 == {"ok": True}
    assert r2 == {"ok": True}
    assert calls["count"] == 1


def test_bad_json_or_http_error_returns_none():
    gemini.clear_cache()

    def error_handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(429, json={"error": "rate limit"})

    def bad_json_handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": "not-json"}]}}]},
        )

    with httpx.Client(transport=httpx.MockTransport(error_handler)) as c1:
        assert (
            gemini.generate_json(
                purpose="parse",
                cache_key="err1",
                system_prompt="sys",
                user_input="x",
                response_schema={"type": "object"},
                api_key="test-key",
                http_client=c1,
            )
            is None
        )

    with httpx.Client(transport=httpx.MockTransport(bad_json_handler)) as c2:
        assert (
            gemini.generate_json(
                purpose="parse",
                cache_key="err2",
                system_prompt="sys",
                user_input="x",
                response_schema={"type": "object"},
                api_key="test-key",
                http_client=c2,
            )
            is None
        )
