# API contract (v1)

Base `/api`. JSON, UTF-8. Times are "HH:mm" strings. Money is whole rupees.

## GET /places
`[{"id":"home","en":"Home","mr":"घर"},{"id":"station","en":"Railway Station","mr":"रेल्वे स्टेशन"}]`

## POST /parse
Request `{"text":"आईला १० पर्यंत घरून स्टेशनला जायचं आहे, जास्त चालता येत नाही"}`

Response
```json
{"from":"home","to":"station","arriveBy":"10:00","lessWalking":true,
 "maxFare":null,"missing":[],"source":"gemini"}
```
`source` is `gemini` or `fallback`. Unknown values are null and listed in `missing`.

## POST /plan
Request (`now` is optional, used for the demo)
```json
{"from":"home","to":"station","arriveBy":"10:00","now":"08:00","lessWalking":false,"maxFare":null}
```
Response: see frontend/mocks/plan-ok.json. Field rules:
- status: OK | BACKUP_ONLY | TIGHT | TOO_LATE
- main.mode: BUS | AUTO
- backup, switchAt: null unless main.mode is BUS
- earliestArrival: only for TOO_LATE, else null
- steps[].type: WALK | BUS | AUTO
- steps[].label: TIMETABLE | ESTIMATE | UNKNOWN
- warnings[]: BACKUP_OVER_BUDGET | SHORT_MARGIN | SHORT_WAIT | LESS_WALKING_AUTO
- map (optional, v1.1): `{"googleMapsUrl": "...", "walkToStopUrl": "...|null", "backupMapsUrl": "...|null"}` — free Google Maps Directions deep-links (no live bus GPS, no API key needed). For `BUS`, `googleMapsUrl` is `transit`, `walkToStopUrl` is `walking` to the board stop, and `backupMapsUrl` is `driving` from the board stop to destination. For `AUTO`, only `googleMapsUrl` (`driving`) is set; the other two are `null`.

## POST /card
Request: the same body as /plan.
Response: see frontend/mocks/card.json. `source` is `gemini` or `template`.

## Errors
HTTP 400 or 500
```json
{"error":{"code":"UNKNOWN_PLACE","message":"Choose a place from the list."}}
```
Codes: INVALID_INPUT, UNKNOWN_PLACE, NO_ROUTE, INTERNAL.
