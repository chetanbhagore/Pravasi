# Product spec

## Problem
A rider cannot tell whether the bus will come, how long to wait, or what to do if it fails.

## Users
- Planner (primary): son or daughter arranging a trip.
- Traveller: elderly parent who follows the card. Installs nothing.
- Secondary: student with a fixed arrival time.

## Features (build these, nothing else)
| ID | Feature | Acceptance |
| --- | --- | --- |
| F1 | Request in plain words or by form (from, to, arrive by, less walking, max fare) | Typed Marathi or English fills the form; user can correct it before planning |
| F2 | Main plan and backup with a "stop waiting at" time | Numbers match the planner rule exactly |
| F3 | Label and checked date on every step | No step without a label |
| F4 | Marathi card, shared on WhatsApp | Readable on a phone at arm's length |
| F5 | "I reached" button on the card | Opens WhatsApp with a ready-typed reply; user presses send |

Stretch, only if ahead at hour 5: voice input (browser speech recognition), Hindi card, map.

## Flow
```mermaid
flowchart TD
  A[Type request or fill form] --> B[Check the filled fields]
  B --> C{Planner}
  C -->|OK| D[Bus plan + backup + stop-waiting time]
  C -->|BACKUP_ONLY| E[Take auto now]
  C -->|TIGHT| F[Auto now, little spare time]
  C -->|TOO_LATE| G[Say so + earliest arrival]
  D --> H[Marathi card]
  E --> H
  F --> H
  H --> I[Share on WhatsApp]
  I --> J[Traveller opens card]
  J --> K[I reached]
```

## Screens
1. **Plan** (`/`): text box, then editable fields, then "Show plan". A small "Demo time" field sets the clock.
2. **Result** (same page): stop-waiting time first, then the route, backup, warnings, "Make card".
3. **Card** (`/card`): large Marathi steps, the backup warning, "I reached".

## Not in scope
Booking, payment, fare comparison across apps, bike taxis, login, history, live tracking,
accessibility claims, "most dependable" ranking.
