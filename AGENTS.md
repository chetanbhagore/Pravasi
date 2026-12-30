# Shared rules (all agents)

## Product
Unified Mobility tells a rider when to stop waiting for the bus and what to take instead,
and turns that into a large-text Marathi card for a family member.
City: Chhatrapati Sambhajinagar. This is a 6-hour hackathon prototype.

## Source of truth
docs/API_CONTRACT.md > docs/ARCHITECTURE.md > docs/PRODUCT.md.
Never change the contract on your own. Propose the change and stop.

## Ownership
- Backend agent edits only backend/. Frontend agent edits only frontend/.
- docs/ changes only when both people agree.

## Hard rules
- Never invent routes, fares, times, live locations, availability or accessibility facts.
- Sample data is shown as sample data on screen and on the card.
- Every journey step carries a label: TIMETABLE, ESTIMATE or UNKNOWN.
- Never say "guaranteed", "live" or "accessible".
- The Gemini key exists only in the backend environment. Never commit it.
- No login, database, booking, payment, live tracking or rider reports.

## Working style
- Show a short plan before editing. Do one prompt's scope only.
- Smallest code that works. Ask before adding any dependency not listed.
- Run the app or tests and report the real result before saying it is done.
