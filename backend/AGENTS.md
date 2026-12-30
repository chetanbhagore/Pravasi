# Backend rules (Chetan)

Stack: Python 3.11+, FastAPI, Uvicorn, Pydantic (bundled), httpx, pytest.
No database, no AI SDK, no extra frameworks.
Call Gemini with `httpx` REST client (8 s timeout, no retry loops).

Structure: `backend/app/{main, config, schemas, data, planner, parse, card, gemini}.py`
- Pydantic schemas match `docs/API_CONTRACT.md` exactly.
- `planner.py` is pure Python: `now` is a parameter. Route handler supplies it
  (request value, else current time in `Asia/Kolkata`).
- Config (env vars): `GEMINI_API_KEY` (optional), `GEMINI_MODEL` (default `gemini-3.8-flash`), `DATA_PATH` (default `data/corridor.json`).
- App must start and work with no API key (`source`: `"fallback"` / `"template"`).
- Serve on port `8080` (`uvicorn app.main:app --host 0.0.0.0 --port 8080 --reload`) so Aditya's Vite proxy (`/api` → `http://localhost:8080`) works with zero changes.
- Centralized exception handlers return the exact contract error shape: `{"error":{"code":"...","message":"..."}}`.
- Cache Gemini results in memory by input. Timeout 8 s. No retry loops.
