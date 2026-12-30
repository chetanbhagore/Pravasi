# Aditya's Antigravity Context — Frontend (Unified Mobility)

> **Paste or load this single file first in Antigravity before starting any frontend task.**
> It locks every endpoint, variable name, enum, UI rule, env var, and git rule so Aditya's frontend merges with Chetan's backend with **zero integration issues**.

---

## 1. Team & Ownership (Merge-Safe Rules)

| Person | Owns | Must NOT edit |
| :--- | :--- | :--- |
| **Chetan** | `backend/` (Python 3.11 + FastAPI `:8080`) | `frontend/` |
| **Aditya** | `frontend/` (React + Vite `:5173`) | `backend/` |
| **Both (only after agreeing)** | `docs/`, `AGENTS.md`, `where-we-are/` | Never change `docs/API_CONTRACT.md` solo |

### Source of Truth Priority
1. `docs/API_CONTRACT.md` (highest — exact wire contract)
2. `docs/ARCHITECTURE.md`
3. `docs/PRODUCT.md`
4. `frontend/AGENTS.md` and `frontend/PROMPTS.md`

If you spot a mismatch with the backend during integration, **do NOT work around it silently in frontend code**—log the mismatch for Chetan and stop.

---

## 2. Product Scope (Exact MVP — Nothing Else)

**Product:** Unified Mobility — *नक्की पोहोचा / Reach for sure*
**City:** Chhatrapati Sambhajinagar · **Context:** 6-hour hackathon prototype
**One-liner:** *Other apps show you a route. We help you finish the journey.*

### Build ONLY these 5 features (F1–F5):
| ID | Feature | Acceptance Criteria |
| :--- | :--- | :--- |
| **F1** | Plain-words request box + editable form (`from`, `to`, `arriveBy`, `lessWalking`, `maxFare`, optional `now` Demo time) | Typing Marathi/Hindi/English and clicking **Fill details** calls `/api/parse` and fills the form. User can edit before planning. Missing fields are highlighted. |
| **F2** | Main plan + backup with prominent **"stop waiting at"** (`switchAt`) time | Never compute times or fares in React—render exact values from `/api/plan`. |
| **F3** | Honesty label (`TIMETABLE` / `ESTIMATE` / `UNKNOWN`) + `checkedAt` date on every step | No step appears without a label. Show sample-data banner whenever `sample === true`. |
| **F4** | Large-text Marathi card at `/card` shared on WhatsApp | Readable at arm's length on a 360 px phone. Card JSON travels in URL fragment (no DB). |
| **F5** | **"पोहोचल्याचं कळवा"** (`I reached`) button on `/card` | Opens `https://wa.me/?text=` with encoded `"मी सुखरूप पोहोचलो आहे."` |

### Optional Stretch (ONLY after F1–F5 work end-to-end at Hour 5):
- **Zero-AI Voice Input (no backend change):** Browser `window.SpeechRecognition` / `window.webkitSpeechRecognition` (`mr-IN` / `hi-IN` / `en-IN`) that writes transcript directly into the F1 plain-text box, plus optional `speechSynthesis` read-aloud. Keep 1-tap sample prompt chips beside the mic button as a safety net.
- Hindi card toggle or simple map.

### Strictly OUT of Scope:
Login, database, booking, payment, fare comparison across apps, bike taxis, live GPS tracking, rider reports, history, accessibility claims, "most dependable" ranking.

### Word Rules (Hard Rules):
- **Never** display `"guaranteed"`, `"live"`, or `"accessible"`.
- Always show the sample-data warning when `sample === true`.
- Never invent routes, fares, times, or fallback calculations on the frontend.

---

## 3. Exact Stack, Env Vars & Proxy Config

- **Stack:** React + Vite, **plain JavaScript**, **plain CSS**.
- **Do NOT install:** UI kits, state libraries (Redux/Zustand), or router libraries (`react-router-dom`). Check `window.location.pathname === '/card'` directly.
- **API calls live ONLY in `frontend/src/api.js`** and export these 4 exact functions:
  - `getPlaces()`
  - `parse(text)`
  - `plan(payload)`
  - `card(payload)`
- **Environment variable** (`frontend/.env.local` or `frontend/.env`):
  ```env
  VITE_USE_MOCKS=true   # During solo UI work: serves frontend/mocks/*.json + inline mocks
  # VITE_USE_MOCKS=false # During integration with Chetan's backend
  ```
- **Vite proxy (`frontend/vite.config.js`):**
  ```js
  import { defineConfig } from 'vite';
  import react from '@vitejs/plugin-react';

  export default defineConfig({
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:8080',
          changeOrigin: true,
        },
      },
    },
  });
  ```
- **CRITICAL:** Always call **relative** paths (`/api/places`, `/api/parse`, `/api/plan`, `/api/card`). **Never hardcode `http://localhost:8080`** in `src/api.js`—that breaks the phone hotspot demo!
- **Phone hotspot demo:** Run `npm run dev -- --host`, open `http://<LAPTOP_LAN_IP>:5173` on the phone. Vite proxies `/api` to Chetan's backend on the laptop.

---

## 4. Exact API Contract & Field Names (LOCKED v1)

Base path: `/api` · JSON, UTF-8 · Times: `"HH:mm"` (24-hour) · Money: whole integer rupees.

### `GET /api/places`
Response `200`:
```json
[
  { "id": "home", "en": "Home", "mr": "घर" },
  { "id": "station", "en": "Railway Station", "mr": "रेल्वे स्टेशन" }
]
```
*(Backend may store `aliases` in `corridor.json`; frontend only uses `id`, `en`, `mr`.)*

### `POST /api/parse`
Request:
```json
{ "text": "आईला १० पर्यंत घरून स्टेशनला जायचं आहे, जास्त चालता येत नाही" }
```
*(Enforce / show 300-character limit on input.)*

Response `200`:
```json
{
  "from": "home",
  "to": "station",
  "arriveBy": "10:00",
  "lessWalking": true,
  "maxFare": null,
  "missing": [],
  "source": "gemini"
}
```
- `source`: `"gemini" | "fallback"` (both are valid—never crash on `"fallback"`).
- Unknown fields are `null` and their field name appears in `missing[]`.
- Frontend highlights every field listed in `missing[]` for the user to fill/confirm.

### `POST /api/plan`
Request (`now` is optional `"HH:mm"` demo clock; omit or empty string when not set):
```json
{
  "from": "home",
  "to": "station",
  "arriveBy": "10:00",
  "now": "08:00",
  "lessWalking": false,
  "maxFare": null
}
```
*(Send `maxFare: null` if input is empty, never `""` or `NaN`. Send `now: null` or omit if Demo time is empty.)*

Response `200` (exact shapes live in `frontend/mocks/plan-ok.json` and `frontend/mocks/plan-too-late.json`):
```json
{
  "status": "OK",
  "sample": true,
  "checkedAt": "2026-12-30",
  "from": { "id": "home", "en": "Home", "mr": "घर" },
  "to": { "id": "station", "en": "Railway Station", "mr": "रेल्वे स्टेशन" },
  "arriveBy": "10:00",
  "leaveBy": "08:33",
  "switchAt": "09:10",
  "earliestArrival": null,
  "main": {
    "mode": "BUS",
    "fareRs": 20,
    "steps": [
      {
        "type": "WALK",
        "minutes": 7,
        "label": "ESTIMATE",
        "title": { "en": "Walk to Sample Chowk", "mr": "नमुना चौकापर्यंत चालत जा" },
        "note": { "en": "Opposite the medical shop", "mr": "मेडिकल दुकानासमोर" }
      }
    ]
  },
  "backup": {
    "mode": "AUTO",
    "fareRs": 150,
    "findMin": 5,
    "rideMin": 25,
    "label": "ESTIMATE"
  },
  "warnings": [],
  "map": {
    "googleMapsUrl": "https://www.google.com/maps/dir/?api=1&origin=...&destination=...&travelmode=transit",
    "walkToStopUrl": "https://www.google.com/maps/dir/?api=1&origin=...&destination=...&travelmode=walking",
    "backupMapsUrl": "https://www.google.com/maps/dir/?api=1&origin=...&destination=...&travelmode=driving"
  }
}
```
> **Optional v1.1 addition (`map`):** Safe to render as `"Open in Google Maps"` links (`target="_blank" rel="noreferrer"`) using `plan.map?.googleMapsUrl`, `plan.map?.walkToStopUrl`, and `plan.map?.backupMapsUrl`. No Google Maps API key or billing needed; opens native Google Maps with real traffic & navigation. For `AUTO` plans, `walkToStopUrl` and `backupMapsUrl` are `null`. Existing mocks without `map` remain valid!

#### Exact Enum Values:
| Field | Allowed Values |
| :--- | :--- |
| `status` | `"OK"` \| `"BACKUP_ONLY"` \| `"TIGHT"` \| `"TOO_LATE"` |
| `main.mode` | `"BUS"` \| `"AUTO"` |
| `backup` | object when `main.mode === "BUS"`, else `null` |
| `switchAt` | `"HH:mm"` when `main.mode === "BUS"`, else `null` |
| `earliestArrival` | `"HH:mm"` ONLY when `status === "TOO_LATE"`, else `null` |
| `steps[].type` | `"WALK"` \| `"BUS"` \| `"AUTO"` |
| `steps[].label` | `"TIMETABLE"` \| `"ESTIMATE"` \| `"UNKNOWN"` |
| `steps[].note` | `{ en, mr }` \| `null` |
| `warnings[]` | `"BACKUP_OVER_BUDGET"` \| `"SHORT_MARGIN"` \| `"SHORT_WAIT"` \| `"LESS_WALKING_AUTO"` |

### `POST /api/card`
Request: **EXACT same body as `POST /api/plan`.**

Response `200` (exact shape in `frontend/mocks/card.json`):
```json
{
  "title": "रेल्वे स्टेशनला १०:०० पर्यंत पोहोचा",
  "lines": [
    "०८:३३ वाजता घरून निघा.",
    "चालत नमुना चौक थांब्यावर जा. खूण: मेडिकल दुकानासमोर.",
    "बस क्रमांक SAMPLE ची वाट पाहा.",
    "स्टेशन थांबा येथे उतरा आणि रेल्वे स्टेशनकडे चालत जा."
  ],
  "switchLine": "०९:१० वाजेपर्यंत बस आली नाही, तर रिक्षा घ्या. अंदाजे भाडे ₹१५०.",
  "sample": true,
  "sampleNote": "ही नमुना माहिती आहे.",
  "shareText": "रेल्वे स्टेशनला १०:०० पर्यंत पोहोचा\n...",
  "source": "template"
}
```
- `switchLine`: string or `null` (when auto is the main plan).
- `source`: `"gemini" | "template"`.
- `sampleNote`: show prominently when `sample === true`.

### Error Shape (HTTP `400` or `500`)
```json
{
  "error": {
    "code": "UNKNOWN_PLACE",
    "message": "Choose a place from the list."
  }
}
```
Allowed `error.code`: `"INVALID_INPUT"` | `"UNKNOWN_PLACE"` | `"NO_ROUTE"` | `"INTERNAL"`.
If the backend is down / unreachable, show a plain error message with a **"Try again"** button and **preserve everything the user typed**.

---

## 5. Exact `/card` Share Link & WhatsApp Encoding Rules

- **NEVER use `btoa()`** — it throws on Marathi/Devanagari UTF-8 characters.
- Build the share URL using the URL fragment (nothing is sent to the server, no DB needed):
  ```js
  const cardUrl = `${window.location.origin}/card#${encodeURIComponent(JSON.stringify(cardData))}`;
  ```
- Decode on `/card`:
  ```js
  const raw = window.location.hash.slice(1);
  const cardData = raw ? JSON.parse(decodeURIComponent(raw)) : null;
  ```
  If empty or invalid JSON, render a clean, plain fallback message—never crash.
- **Send on WhatsApp button** (on card preview):
  ```js
  const msg = `${cardData.shareText}\n\n${cardUrl}`;
  const waUrl = `https://wa.me/?text=${encodeURIComponent(msg)}`;
  ```
- **"पोहोचल्याचं कळवा" (I reached) button** (on `/card`):
  ```js
  const reachedUrl = `https://wa.me/?text=${encodeURIComponent("मी सुखरूप पोहोचलो आहे.")}`;
  ```

---

## 6. Design Tokens (Bus-Stop Sign Feel)

| Token | Value | Use |
| :--- | :--- | :--- |
| `--ink` | `#14213D` | Primary text & structure |
| `--white` | `#FFFFFF` | Background |
| `--bus-green` | `#0B6E4F` | Primary action buttons |
| `--signal-yellow` | `#FFC400` | **ONLY** for the stop-waiting moment (`switchAt` / `switchLine` fork) |
| `--slate` | `#5B6472` | Secondary text, labels, dates |
| `--late-red` | `#B3261E` | `TOO_LATE` status |
| Font | `"Mukta"` (Google Fonts: Latin + Devanagari), fallback `sans-serif` | All text |
| Sizes | Body `18px` · Card text `22px` · Switch time `48px` bold | 360 px mobile-first |
| Buttons | Min height `48px`, visible focus outline, high contrast | All interactive buttons |

**Signature visual element:** Vertical route line with stops; at `switchAt`, the line forks to the auto backup in signal yellow (`#FFC400`). Keep everything else calm and plain.

**Copy rules (short & plain):** Buttons say exactly what happens: `"Fill details"`, `"Show plan"`, `"Make card"`, `"Send on WhatsApp"`, `"पोहोचल्याचं कळवा"`.

---

## 7. Git Sync Workflow

```bash
# Always pull before starting or pushing
git pull --rebase origin main

# Work ONLY inside frontend/
git add frontend/
git commit -m "feat(frontend): <short description>"
git push origin main
```

---

## 8. Integration Test Matrix (Verify Together at Hour 3+)

With `arriveBy = "10:00"` and sample data (`home` → `station`):

| `now` (Demo time) | Extra | Expected Result |
| :--- | :--- | :--- |
| `08:00` | — | `OK`, `leaveBy: "08:33"`, `switchAt: "09:10"` |
| `08:45` | — | `OK`, `leaveBy: "08:45"`, warning `SHORT_WAIT` |
| `09:05` | — | `BACKUP_ONLY`, `main.mode: "AUTO"`, `switchAt: null` |
| `09:25` | — | `TIGHT`, `main.mode: "AUTO"`, warning `SHORT_MARGIN` |
| `09:40` | — | `TOO_LATE`, `earliestArrival: "10:10"` |
| `08:00` | `maxFare: 100` | `OK`, warning `BACKUP_OVER_BUDGET` |
| No Gemini key | — | App still works; `source: "fallback"` / `"template"` |

---

## 9. Prompt Order for Aditya (from `frontend/PROMPTS.md`)
Start every Antigravity session with:
> Read `AGENTS.md`, `frontend/ADITYA_CONTEXT.md`, `frontend/AGENTS.md`, `docs/PRODUCT.md`, and `docs/API_CONTRACT.md`. Edit only `frontend/`.

Then run prompts in order: **F1 Setup** → **F2 Plan screen** → **F3 Result** → **F4 Join backend (with Chetan)** → **F5 Card page** → **F6 Share** → **F7 Polish**.
