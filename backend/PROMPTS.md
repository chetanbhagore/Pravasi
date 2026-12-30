# Chetan's prompts — Python FastAPI (paste one at a time)

Start every session with:
> Read `AGENTS.md`, `backend/AGENTS.md`, `docs/ARCHITECTURE.md` and `docs/API_CONTRACT.md`. Edit only `backend/`.

## B1 Setup
> Create a FastAPI project in `backend/` (`app/main.py`, `app/config.py`, `app/schemas.py`, `requirements.txt`). Keep `backend/data/corridor.json`.
> Add `GET /api/places` returning the stub, contract error handlers, and `tests/test_api.py`.
> Done when: `uvicorn app.main:app --port 8080` starts, `pytest` passes, and `curl http://localhost:8080/api/places` returns the places.

## B2 Data
> Add Pydantic models and `app/data.py` that loads and validates `corridor.json` at startup.
> Fail startup with a clear message if a field is missing, a time value is not positive,
> or a route refers to an unknown place. Make `/api/places` use it.
> Done when: a broken copy of the file stops startup with a readable reason.

## B3 Planner (most important)
> First write pytest tests from the end-to-end table in `docs/BUILD_PLAN.md`.
> Then implement `app/planner.py` exactly as the planner rule in `docs/ARCHITECTURE.md`,
> and `POST /api/plan`. Add each warning listed under Modifiers. `NO_ROUTE` for a pair not in the data.
> Match `frontend/mocks/plan-ok.json` field for field.
> Done when: tests pass and the curl output for `now=08:00` equals the mock.

## B4 Parse
> Implement `app/gemini.py` (via `httpx`, 8 s timeout, in-memory cache) and `POST /api/parse` using prompt 1 in `docs/AI_PROMPTS.md`.
> Add a keyword fallback: place aliases, times like `"10"`, `"10:30"`, `"१०"`, words for less walking.
> If `from` and `to` cannot be told apart, leave them `null`. Test both paths without network.
> Done when: the Marathi sample returns correct fields with a key, and safe output without one.

## B5 Card
> Implement `POST /api/card` using prompt 2, its validation checks and the fixed template.
> Python substitutes all placeholders, converts digits to Devanagari, and builds `shareText`.
> For `BACKUP_ONLY`, `TIGHT` and `TOO_LATE` use the auto wording; `TOO_LATE` must say the arrival will be late.
> Done when: a model reply containing a digit is rejected and the template is returned.

## B6 Harden
> Review `backend/` against `AGENTS.md`: key never logged, input limit 300, all errors use the contract shape,
> app works with no key. List problems first, then fix only those. No new features.
