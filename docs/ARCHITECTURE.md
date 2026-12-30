# Architecture

## Components
```mermaid
flowchart LR
  P[Planner's phone or laptop] --> FE[React + Vite :5173]
  FE -->|/api via Vite proxy| BE[FastAPI :8080]
  subgraph BE_inner[Backend]
    C[Routes] --> PS[parse.py]
    C --> PL[planner.py - pure Python]
    C --> CS[card.py]
    PS --> GC[gemini.py]
    CS --> GC
    PL --> REPO[data.py]
  end
  BE --- BE_inner
  REPO --> J[(corridor.json)]
  GC --> G[Gemini API]
  FE -->|wa.me link| W[WhatsApp] --> T[Traveller opens /card]
```

| Part | Job | Must not |
| --- | --- | --- |
| Frontend | Forms, result, card, sharing | Compute times or call Gemini |
| ParseService (`parse.py`) | Words to fields | Invent a place |
| PlannerService (`planner.py`) | All times, status, warnings | Call Gemini or read the system clock directly |
| CardService (`card.py`) | Marathi card from the plan | Let the model write numbers |
| CorridorRepository (`data.py`) | Load and validate JSON at startup | Write anything |

## Request sequence
```mermaid
sequenceDiagram
  participant U as User
  participant F as Frontend
  participant B as Backend
  participant G as Gemini
  U->>F: "आईला १० पर्यंत स्टेशनला पोहोचायचं आहे"
  F->>B: POST /api/parse
  B->>G: extract fields (JSON schema)
  G-->>B: fields
  B-->>F: fields + missing[]
  U->>F: confirms fields
  F->>B: POST /api/plan
  B-->>F: plan (no AI)
  F->>B: POST /api/card
  B->>G: wording with placeholders
  G-->>B: lines
  B-->>F: card (numbers inserted by Python)
```

## Planner rule
All times are minutes after midnight, same day. margin = 10.

    latestBusBoard = arriveBy - bus.rideMin - bus.walkFromStopMin - margin
    latestAutoStart = arriveBy - auto.findMin - auto.rideMin - margin
    switchAt = min(latestBusBoard, latestAutoStart)
    leaveBy = max(now, switchAt - bus.headwayMin - bus.walkToStopMin)

| Status | Condition | Result |
| --- | --- | --- |
| OK | now + walkToStop <= switchAt | Bus is main, auto is backup |
| BACKUP_ONLY | else, now <= latestAutoStart | Auto now |
| TIGHT | else, now + findMin + rideMin <= arriveBy | Auto now, less than the margin left |
| TOO_LATE | else | Auto, show earliestArrival |

Modifiers:
- OK but now + walkToStop > switchAt - headway: add warning SHORT_WAIT (a bus may not be due in time).
- TIGHT: add warning SHORT_MARGIN.
- lessWalking: if walkToStop + walkFromStop > 15, the auto is main (BACKUP_ONLY, TIGHT or TOO_LATE by the same
  time tests) and add warning LESS_WALKING_AUTO.
- maxFare below the auto fare: add warning BACKUP_OVER_BUDGET.
- Auto as main: backup, switchAt are null and leaveBy = now.

Sample check: arrive 10:00, ride 35, walk after 5, walk before 7, headway 30, auto 5 + 25
gives latestBusBoard 09:10, latestAutoStart 09:20, switchAt 09:10, leaveBy 08:33.

Why leaveBy works (when now allows it): the rider is at the stop one full headway before
switchAt, so one bus is due in that window. It does not promise that the bus comes.

## Card delivery without a database
The frontend puts the card JSON in the URL fragment: `/card#<encodeURIComponent(JSON)>`.
The fragment is not sent to the server. The WhatsApp message carries the card text too,
so it is useful even if the link does not open.

For the phone demo: laptop and phone on one hotspot, run `npm run dev -- --host`,
and open the app by the laptop's network IP (a localhost link will not open on a phone).

## Failure handling
| Failure | Behaviour |
| --- | --- |
| Gemini slow (8 s), errors or rate limit | Parse: keyword fallback. Card: fixed template. Response says source |
| Model returns bad JSON or unknown place | Treat as failure |
| Backend down | Frontend shows a plain error with "Try again" |
| Field missing | Ask for it in the form, never guess |

## Security and privacy
Key in GEMINI_API_KEY only. Do not log request text. Store nothing.
Limit input to 300 characters. Use made-up people and places of residence.
