# Build plan

| Time | Chetan (backend) | Aditya (frontend) | Sync check |
| --- | --- | --- | --- |
| 0:00-0:30 | B1 setup | F1 setup | Read the contract together, then freeze it |
| 0:30-2:00 | B2 data, B3 planner | F2 plan screen, F3 result (mocks) | Planner tests pass |
| 2:00-3:00 | B3 finish, endpoint | F3 finish | **First real join** at 3:00 (F4) |
| 3:00-4:00 | B4 parse | F5 card page | Marathi request fills the form |
| 4:00-5:00 | B5 card | F6 sharing | Card opens on a real phone. **Feature freeze at 5:00** |
| 5:00-6:00 | B6 harden | F7 polish | Two full demo runs, screen recording |

## Git
Separate folders, so commit small and often to main. `git pull --rebase` before each push.
Never let an agent reformat or delete files outside its folder.

## End-to-end tests (arrive 10:00, sample data)
| now | Expect |
| --- | --- |
| 08:00 | OK, leaveBy 08:33, switchAt 09:10 |
| 08:45 | OK, leaveBy 08:45, warning SHORT_WAIT |
| 09:05 | BACKUP_ONLY |
| 09:25 | TIGHT |
| 09:40 | TOO_LATE, earliestArrival 10:10 |
| 08:00, maxFare 100 | OK with BACKUP_OVER_BUDGET |
| Gemini key removed | App still works, source fallback/template |

## Demo (3 minutes)
1. Problem: autos on strike, buses crowded (23 November 2026).
2. Set demo time 08:00. Type the Marathi request.
3. Show the 09:10 stop-waiting time and the labels.
4. Send the card to the second phone.
5. "The bus did not come." Read the card's backup line. Press "I reached".

Say that times and fares are sample data.

If asked about strike days: this version does not detect them, and its backup assumes autos are running.

## Before the day (route data)
Ride or check one corridor: stops, landmark, frequency, ride time, walk times, bus fare,
usual auto fare and time, date checked. Replace corridor.json and set sample to false
only for values you actually verified.
