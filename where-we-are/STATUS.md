# Where We Are — Live Progress Tracker

**Last updated:** 2026-12-30  
**Project:** Unified Mobility (*नक्की पोहोचा / Reach for sure*) — Chhatrapati Sambhajinagar  
**Team:** Chetan (Backend · `backend/`) · Aditya (Frontend · `frontend/`)

---

## Current Phase: Pre-Build Sync & Repo Setup ✅

### Completed Till Now
- [x] Reviewed all 3 product/research documents (`Final Plan`, `Improved Idea Document`, `Complete Solution Blueprint`).
- [x] Audited `Starter pack/unified-mobility-pack` and promoted clean monorepo structure (`AGENTS.md`, `docs/`, `backend/`, `frontend/`) to repo root.
- [x] Drafted defensible 4-pillar USP (see [`USP_AND_NO_AI_NOTES.md`](./USP_AND_NO_AI_NOTES.md)).
- [x] Evaluated zero-AI voice control + deterministic intent/card fallback option (<45 min vs. 4 hr AI build).
- [x] Created single drop-in sync context file for Aditya: [`../frontend/ADITYA_CONTEXT.md`](../frontend/ADITYA_CONTEXT.md).
- [x] Created `.gitignore` protecting secrets, build outputs, `node_modules`, `target`, and local duplicate zip archives.
- [x] Created `where-we-are/` progress tracking docs.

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
| Backend | B1 Setup (Spring Boot + `/api/places` + error handler) | Chetan | Pending | Next up |
| Backend | B2 Data (`CorridorRepository` + validation) | Chetan | Pending | `backend/data/corridor.json` ready |
| Backend | B3 Planner (`PlannerService` + JUnit + `/api/plan`) | Chetan | Pending | Pure Java; matches `plan-ok.json` |
| Backend | B4 Parse (`/api/parse` + keyword fallback) | Chetan | Pending | Works with or without Gemini key |
| Backend | B5 Card (`/api/card` + template + digit check) | Chetan | Pending | Devanagari substitution in Java |
| Backend | B6 Harden (key safety, 300-char limit, error shape) | Chetan | Pending | No new features |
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
├── backend/                  # Chetan's workspace (Java 21 + Spring Boot)
│   ├── AGENTS.md
│   ├── PROMPTS.md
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
