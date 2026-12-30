# Where We Are — Live Progress Tracker

**Last updated:** 2026-12-30  
**Project:** Unified Mobility (*नक्की पोहोचा / Reach for sure*) — Chhatrapati Sambhajinagar  
**Team:** Chetan (Backend · `backend/`) · Aditya (Frontend · `frontend/`)

---

## Current Phase: Full-Stack MVP Complete (Backend + Frontend + Voice Mode) ✅ — Ready for Real-Phone & Browser Demo QA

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
- [x] Built complete **Frontend (`frontend/`)** per Master Build Brief (Phases 1–4: F1–F7 + **Voice Mode**):
  - `src/api.js` (relative `/api/*` + `VITE_USE_MOCKS`), `src/copy.js` (plain-language statuses, warnings, labels, safe UTF-8 WhatsApp/URL helpers without `btoa`), `src/voice.js` (Web Speech API STT+TTS + zero-AI `mr`/`hi`/`en` command router).
  - `VoiceBar.jsx`, `ResultView.jsx` (yellow `switchAt` panel, vertical BUS→AUTO fork timeline, Google Maps deep-links, honest labels + `checkedAt`), `CardView.jsx` (22px+ Marathi Saathi card, WhatsApp share, `"पोहोचल्याचं कळवा"`, print button).
  - Verified: `vite build` clean (1.96 s), voice/card unit checks passed, static hygiene clean (0 hits), live Vite proxy (`:5173`) → FastAPI (`:8080`) passed all 4 endpoints.
- [x] Pulled Aditya's UI commit (`e32e22a`, `Pravasi · नक्की पोहोचा` with `PlanForm`, `PlanResult`, `RouteMap`, `CardPreview`, `CardPage`) and merged cleanly:
  - Upgraded `RouteMap.jsx`: **A→B red** (`#B3261E`, walk/wait till stop), **B→C green** (`#0B6E4F`, bus leg), **yellow auto backup fork** (`#FFC400`), real browser **Show my GPS location** button (`navigator.geolocation` — no fake vehicle dot), and backend **Google Maps deep-links**.
  - Removed hardcoded `12`/`08:45` ETA fallback in `PlanResult.jsx` (shows only when backend returns them).
  - Re-wired zero-AI **Voice Mode** (`VoiceBar.jsx` + `voice.js`) into Aditya's `App.jsx` & `CardPage.jsx`.
  - Verified: `vite build` clean (`2270 modules`), `pytest` **37/37 passed**, live `:5173` → `:8080` healthy.
- [x] Added **real Leaflet + OpenStreetMap map**, **22 Chhatrapati Sambhajinagar places / 146 sample routes**, `map.coords` on `/api/plan`, and honest **Uber/Rapido direct handoff buttons** (no fake live vehicle GPS, no scraped/invented fares):
  - Verified: `pytest` **37/37 passed**, `vite build` clean (`2274 modules`).
- [x] Wired free **OSRM road geometry (`router.project-osrm.org`)** into `RouteMap.jsx` with automatic graceful fallback to straight `A→B` red / `B→C` green / yellow dashed estimate lines when OSRM is unreachable. Confirmed `tile.openstreetmap.org` (`HTTP 200`) and `basemaps.cartocdn.com` (`HTTP 200`) load cleanly on this network; all **462 route pairs (`22 × 21`)** active.
- [x] Redesigned UI to **mobile-first bottom-sheet + top Leaflet map** (desktop side-by-side responsive): floating origin/GPS pill, `"Where are you going?"` + yellow **`बोलें`** voice pill, Pickup/Drop **`⇅ Switch`** card, 4 Explore tiles, Popular places quick list, and 4 live bottom tabs (`Plan`, `Route`, `Card`, `More` — zero fake login/parcel/coins/ads). Verified: `vite build` clean (`2275 modules`), `pytest` **37/37 passed**, live `:5173` healthy.
- [x] Implemented **Inclusive Mobility Engine** (backend + frontend): `Wheelchair Mode`, `Visual Assistance` (voice + large text + high contrast), `Hearing Assistance` (visual toast + device vibration), optional `localStorage` profile (save/temp/clear, no login), EN/HI/MR accessibility parsing, preference-aware zero-transfer/low-walk ranking, and honest `UNKNOWN` barrier breakdown panel (`Step-free`, `Stairs`, `Ramp`, `Slope`, `Boarding`, `Crossings`, `Surface`). Verified: `pytest` **39/39 passed**, `vite build` clean (`2277 modules`).
- [x] Added elevated **center yellow `बोलें` voice FAB button** in the bottom bar (`Plan` · `Route` · **`[MIC]`** · `Card` · `More`) + floating live transcript pill showing **`Gemini AI`** / **`Fallback parser`** badge + 1-tap **`Copy trip for Rapido`** button (no scraping/bot automation of Rapido). Verified: `vite build` clean (`2277 modules`).
- [x] Imported official **Aurangabad Smart City Bus Division (Majhi Smart Bus) PDF timetable (15/08/2022)**:
  - Saved 19 official routes (`3, 4, 5, 6, 7, 8, 10, 12, 15, 16, 17, 19, 22, 25, 36, 38, 41, 43, 44`), passes (`₹80` day pass), and helpline (`7507953828`) in `backend/data/smart_city_routes_2022.json` and exposed `GET /api/smart-city-routes`.
  - Enriched **62 route pairs** in `corridor.json` with real route numbers, headways, first/last bus times, and `TIMETABLE` labels.
  - Collapsed the 7-box `UNKNOWN` barrier grid into a clean expandable `<details>` bar and added the official **₹80 Day Pass / PDF date** strip in `PlanResult.jsx`. Verified: `pytest` **39/39 passed**, `vite build` clean (`2278 modules`).
- [x] Added **Along-route stop / errand finder** (`searchAlongRoute` in `nominatim.js` + orange `stopPin` in `RouteMap.jsx` + `.stop-along-card` in `PlanResult.jsx`) and fixed Nominatim multi-word queries (`bakery`/`pastry`, `pharmacy`, `atm`, `cafe`, `supermarket`). Reduced **voice search lag** by suppressing Nominatim calls while listening and adding a **`Done · Search now`** button inside the Voice Guide sheet.
- [x] Prepared **Vercel (frontend) + Render (backend)** deployment config: `frontend/vercel.json` (SPA rewrite for `/card`), `VITE_API_BASE_URL` in `frontend/src/api.js` + `frontend/.env.example`, `CORSMiddleware` + `GET /health` in `backend/app/main.py`, and `render.yaml` Blueprint at repo root (no secrets committed).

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
| Frontend | F1 Setup (Vite React + proxy + `src/api.js` + mocks) | Built | Done | `vite build` clean (1.96 s) |
| Frontend | F2 Plan screen (text box + editable form) | Built | Done | 360 px mobile-first + sample chips |
| Frontend | F3 Result view (switch time + yellow fork + labels) | Built | Done | All 4 statuses + Google Maps deep links |
| Frontend | F4 Join backend (`VITE_USE_MOCKS=false`) | Verified | Done | Live `:5173` → `:8080` all 4 endpoints `200` |
| Frontend | F5 Card page (`/card` hash decode + I reached) | Built | Done | Safe UTF-8 decode, no `btoa` |
| Frontend | F6 WhatsApp share (preview + `wa.me`) | Built | Done | Full text + card URL; test on phone hotspot next |
| Frontend | F7 Polish (360 px, focus, contrast, errors) | Built | Done | Visual check in Chrome/phone still recommended |
| Stretch | Browser Web Speech API Voice Mode (`mr`/`hi`/`en`) | Built | Done | Hands-free commands + trip parsing + read aloud |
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
