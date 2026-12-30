# Decisions Log

**Last updated:** 2026-12-30

| # | Decision | Reason | Impact |
| :--- | :--- | :--- | :--- |
| D1 | Build the sharp **"Reach for sure" (*नक्की पोहोचा*)** companion, NOT an all-in-one booking/fare-comparison aggregator. | Google Maps (*Ask Maps*), Uber (*Connected Journeys* + *Uber for Seniors*), Chalo, Majhi Smart Bus, and Tummoc already cover tracking, booking, and chat. | Booking, payment, fare comparison, bike taxis, login, DB, live tracking, and rider reports are **cut**. |
| D2 | **API contract (`docs/API_CONTRACT.md` v1) is frozen.** | Prevents frontend/backend integration breakage during the 6-hour build. | Chetan edits only `backend/`, Aditya edits only `frontend/`. Contract changes require both to agree. |
| D3 | **No database for `/card` delivery.** | Eliminates DB setup/hosting time. | Card JSON goes in URL fragment (`/card#<encodeURIComponent(JSON)>`), never `btoa()`. `shareText` carries full backup text in WhatsApp. |
| D4 | **No AI math — planner is 100% pure Python.** | LLMs must not invent times, fares, or routes. | `planner.py` computes `leaveBy`, `switchAt`, `status`, `warnings`. Python substitutes every number into Marathi templates. |
| D5 | **Zero-AI / no-key mode is a first-class path.** | Avoids 4-hour AI debugging risk and rate-limit failures. | Backend MUST start and pass every flow without `GEMINI_API_KEY` (`source: "fallback"` / `"template"`). Gemini is optional/progressive enhancement for natural-language extraction & wording. |
| D6 | **Voice input = browser Web Speech API (`mr-IN`/`hi-IN`/`en-IN`), stretch only.** | Zero backend work, zero API key, ~15–20 min build instead of hours. | Lives purely in `frontend/` filling the same text input for `/api/parse`. Always paired with preset chips in case noisy mic fails. |
| D7 | **Never say `"guaranteed"`, `"live"`, or `"accessible"`.** | Data honesty rules from all three docs. | Every step shows `TIMETABLE`, `ESTIMATE`, or `UNKNOWN` + `checkedAt`. Sample data always shows a visible sample notice. |
| D8 | **Keep original `Starter pack/` out of git via `.gitignore`.** | Contains duplicate loose files and `.zip` archives (~110 KB). | Clean repo root (`AGENTS.md`, `docs/`, `backend/`, `frontend/`, `where-we-are/`) pushed to GitHub. |
| D9 | **Mirror `ADITYA_CONTEXT.md` locally in `Starter pack/`.** | Chetan mentioned Aditya has the starter pack folder. | Canonical copy is tracked at `frontend/ADITYA_CONTEXT.md`; local copy also placed in `Starter pack/ADITYA_CONTEXT.md`. |
| D10 | **Switch backend from Java/Spring Boot to Python 3.11 + FastAPI (`:8080`).** | Faster iteration for a 6-hour hackathon; lighter dependencies (`fastapi`, `uvicorn`, `httpx`, `pytest`). | Port stays `:8080` and `docs/API_CONTRACT.md` v1 is completely unchanged, so Aditya's frontend needs zero changes. |
| D11 | **Add optional free Google Maps deep-links (`map`) in `POST /api/plan` (v1.1).** | Connects origin → bus stop → destination and opens real Google Maps navigation/traffic with **zero API key, zero billing, and zero fake live bus GPS**. | Backward-compatible optional field (`googleMapsUrl`, `walkToStopUrl`, `backupMapsUrl`); automatically uses `lat,lng` when verified coordinates are added to `corridor.json`. |
