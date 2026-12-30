# Unified Mobility: Antigravity spec pack

Chetan = backend. Aditya = frontend. One git repo, two folders.

## What is in here
| File | For |
| --- | --- |
| `AGENTS.md` | Shared rules for both agents |
| `docs/PRODUCT.md` | Features, scope, user flow, screens |
| `docs/ARCHITECTURE.md` | System design, sequence, planner rule, failure handling |
| `docs/API_CONTRACT.md` | The agreement between frontend and backend (locked v1) |
| `docs/AI_PROMPTS.md` | Prompts the app sends to Gemini |
| `docs/BUILD_PLAN.md` | Six-hour timeline, git flow, tests, demo |
| `backend/AGENTS.md`, `backend/PROMPTS.md` | Chetan |
| `frontend/ADITYA_CONTEXT.md` | **Aditya — single drop-in context file for Antigravity** |
| `frontend/AGENTS.md`, `frontend/PROMPTS.md` | Aditya |
| `backend/data/corridor.json` | Sample route data (replace with checked data) |
| `frontend/mocks/` | Sample responses, so Aditya never waits for the backend |
| `where-we-are/` | Progress tracker (`STATUS.md`), decisions (`DECISIONS.md`), USP & zero-AI notes |

## Start
1. Check the hackathon rules on material prepared beforehand.
2. Clone this repo. Open the repo root in Antigravity.
3. **Aditya:** feed `frontend/ADITYA_CONTEXT.md` first, then run prompts from `frontend/PROMPTS.md` one at a time.
4. **Chetan:** run prompts from `backend/PROMPTS.md` one at a time.
5. After each prompt, run the "Done when" check yourself, then commit (`git pull --rebase` before pushing).
6. Update `where-we-are/STATUS.md` as steps finish.

Each prompt names the files to read, so it works even if a folder's `AGENTS.md` is not loaded automatically.

## Needs
Java 21, Maven wrapper, Node LTS, optional Gemini API key from AI Studio (backend only, in `GEMINI_API_KEY` env var — app also works with no key via fallback/template mode).
