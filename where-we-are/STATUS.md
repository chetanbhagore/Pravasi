# Where We Are — Live Progress Tracker

**Last updated:** 2026-12-30  
**Project:** Unified Mobility (*नक्की पोहोचा / Reach for sure*) — Chhatrapati Sambhajinagar  
**Team:** Chetan (Backend · `backend/`) · Aditya (Frontend · `frontend/`)

---

## Current Phase: Backend B1–B6 Complete ✅ — Ready for Frontend Join (F4)

### Completed Till Now
- [x] Reviewed all 3 product/research documents (`Final Plan`, `Improved Idea Document`, `Complete Solution Blueprint`).
- [x] Audited `Starter pack/unified-mobility-pack` and promoted clean monorepo structure (`AGENTS.md`, `docs/`, `backend/`, `frontend/`) to repo root.
- [x] Drafted defensible 4-pillar USP (see [`USP_AND_NO_AI_NOTES.md`](./USP_AND_NO_AI_NOTES.md)).
- [x] Evaluated zero-AI voice control + deterministic intent/card fallback option (<45 min vs. 4 hr AI build).
- [x] Created single drop-in sync context file for Aditya: [`../frontend/ADITYA_CONTEXT.md`](../frontend/ADITYA_CONTEXT.md).
- [x] Created `.gitignore` protecting secrets, build outputs, `node_modules`, `.venv`, `__pycache__`, and local duplicate zip archives.
- [x] Created `where-we-are/` progress tracking docs.
- [x] Pushed initial repo to GitHub (`https://github.com/chetanbhagore/Pravasi.git`, branch `main`).
- [x] Pivoted backend stack from Java/Spring Boot → **Python 3.11 + FastAPI** (port `:8080`, zero API contract changes for Aditya).
- [x] Completed **B1 Setup** (`backend/app/{main,config,schemas}.py`, `requirements.txt`, `pytest.ini`, `tests/test_api.py`): `pytest` 2/2 passed (1.14 s) and live `GET /api/places` returned exact UTF-8 JSON.
- [x] Completed **B2 Data** (`backend/app/data.py`, `tests/test_data.py`, wired `/api/places`): validates `corridor.json` at startup (`utf-8-sig`), rejects missing fields, non-positive times, and unknown places with readable errors. `pytest` 8/8 passed.
- [x] Completed **B3 Planner** (`backend/app/planner.py`, `POST /api/plan`, `tests/test_planner.py`): pure Python rule, IST clock default, exact 1:1 match with `plan-ok.json` and `plan-too-late.json`, all 7 end-to-end cases + `lessWalking` rule passing.
- [x] Completed **B4 Parse** (`backend/app/gemini.py`, `backend/app/parse.py`, `POST /api/parse`, `tests/test_parse.py`, `tests/test_gemini.py`): Gemini REST client (8 s timeout, in-memory cache, zero key/input logging) + Marathi/Hindi/English deterministic keyword fallback.
- [x] Completed **B5 Card** (`backend/app/card.py`, `POST /api/card`, `tests/test_card.py`): placeholder checks (rejects ASCII & Devanagari digits, unknown placeholders), fixed Marathi template, Devanagari conversion, `TOO_LATE` explicit late notice, `shareText`.
- [x] Completed **B6 Harden**: grep audit clean (no `print`/logging, no `guaranteed`/`live`/`accessible`), 300-char limit enforced, all errors match contract shape, **36/36 pytest passing (1.15 s)**, and live 4-endpoint smoke test verified with **no `GEMINI_API_KEY`**.
- [x] Added **Option A: Google Maps deep-links (`map`)** in `POST /api/plan` (v1.1, optional & backward-compatible): `googleMapsUrl`, `walkToStopUrl`, `backupMapsUrl` (uses real `lat,lng` automatically when added to `corridor.json`, zero billing/key, no fake live bus GPS). Updated `docs/API_CONTRACT.md` & `frontend/ADITYA_CONTEXT.md`.

### Pending / Next Steps
- [ ] **GitHub Push:** Create empty GitHub repo (or share URL) and push `main` so Aditya can clone/pull immediately.
- [ ] **Aditya (Frontend):** Load `frontend/ADITYA_CONTEXT.md` in Antigravity, start **F1 → F2 → F3** using `VITE_USE_MOCKS=true`.
- [ ] **Chetan (Backend):** Start **B1 Setup → B2 Data → B3 Planner → B4 Parse → B5 Card → B6 Harden**.
- [ ] **Sync Check (Hour 3):** Turn `VITE_USE_MOCKS=false` and run the 7-case end-to-end test matrix together.
- [ ] **Feature Freeze (Hour 5):** Verify `/card` opens on a second phone over hotspot (`--host`).
- [ ] **Demo Rehearsal (Hour 6):** Two clean 3-minute runs + backup screen recording.

---

## Build Track Status

| Track | Step | Owner | Status | Notes |
| :--- | :--- | :--- | :--- | :--- |
| Backend | B1 Setup (FastAPI + `/api/places` + error handler) | Chetan | Done | `pytest` 2/2 passed, live `:8080` verified |
| Backend | B2 Data (`app/data.py` + `corridor.json` validation) | Chetan | Done | `pytest` 8/8 passed; broken file stops startup cleanly |
| Backend | B3 Planner (`app/planner.py` + pytest + `/api/plan`) | Chetan | Done | Exact 1:1 match with `plan-ok` & `plan-too-late` mocks |
| Backend | B4 Parse (`/api/parse` + keyword fallback) | Chetan | Done | Works with Gemini key or zero-AI fallback |
| Backend | B5 Card (`/api/card` + template + digit check) | Chetan | Done | Rejects raw digits; Devanagari `shareText` verified |
| Backend | B6 Harden (key safety, 300-char limit, error shape) | Chetan | Done | 36/36 pytest; 4-endpoint live check clean (no key) |
| Frontend | F1 Setup (Vite React + proxy + `src/api.js` + mocks) | Aditya | Pending | Context file ready |
| Frontend | F2 Plan screen (text box + editable form) | Aditya | Pending | 360 px mobile-first |
| Frontend | F3 Result view (switch time + yellow fork + labels) | Aditya | Pending | Test `plan-ok` & `plan-too-late` |
| Frontend | F4 Join backend (`VITE_USE_MOCKS=false`) | Both | Pending | Target: Hour 3 |
| Frontend | F5 Card page (`/card` hash decode + I reached) | Aditya | Pending | Never use `btoa` |
| Frontend | F6 WhatsApp share (preview + `wa.me`) | Aditya | Pending | Test on real phone via `--host` |
| Frontend | F7 Polish (360 px, focus, contrast, errors) | Aditya | Pending | Post-freeze |
| Stretch | Browser Web Speech API voice input (no AI model) | Aditya | Optional | Only if ahead at Hour 5 |
| Data | Field-verify 1 local corridor (stops, fare, date) | Team | Pending | Replace `sample: true` only when verified |

---

## Repo Layout (Clean Root)
```text
.
├── AGENTS.md                 # Shared rules for both agents
├── README.md                 # Quickstart
├── docs/                     # Locked specs (API_CONTRACT, ARCHITECTURE, PRODUCT, AI_PROMPTS, BUILD_PLAN)
├── backend/                  # Chetan's workspace (Python 3.11 + FastAPI :8080)
│   ├── AGENTS.md
│   ├── PROMPTS.md
│   ├── requirements.txt
│   ├── pytest.ini
│   ├── app/
│   ├── tests/
│   └── data/corridor.json
├── frontend/                 # Aditya's workspace (React + Vite)
│   ├── ADITYA_CONTEXT.md     # Single drop-in context file for Aditya's Antigravity
│   ├── AGENTS.md
│   ├── PROMPTS.md
│   └── mocks/
└── where-we-are/             # Running progress & decision log
    ├── STATUS.md
    ├── DECISIONS.md
    └── USP_AND_NO_AI_NOTES.md
```
