# Final Product Positioning — Unified Mobility (Pravasi · नक्की पोहोचा)

**Locked:** 2026-12-30  
**Tagline:** *Every way to move. Every person included.*  
**Flagship USP:** *"We don't just find you a route. We find a journey that works for you."*

## Three Pillars
1. **Universal Mobility** — public city buses (19 official Smart City routes from PDF `15/08/2022`), walking, autos, live Nominatim place search, OpenStreetMap + OSRM routing, and honest handoffs to Uber / Rapido / Google Maps.
2. **Intelligent Mobility** — Gemini-powered multilingual request parsing & card wording (`mr`/`hi`/`en`) with deterministic fallback, elevated center **`बोलें`** voice button, and pure Python planner computing `leaveBy` and `switchAt`.
3. **Inclusive Mobility** — preference-aware routing for Wheelchair, Visual, Hearing, Elderly, and General commuters; explicit confidence labels (`VERIFIED`, `REPORTED`, `UNKNOWN`, `INACCESSIBLE`); and community barrier reporting.

## 3-Minute Flagship Demo: “One Journey, Different People”
**Route:** `MIT College → Railway Station`
1. **Commuter:** Bus + Auto backup (`leaveBy`, yellow `STOP WAITING AT` cutoff, `Route` map with real place names).
2. **Wheelchair:** Tap persona → planner switches to zero-transfer, lower-walking option and exposes honest `UNKNOWN` barriers (never claims unverified step-free!).
3. **Elderly:** Less walking + 1-tap Marathi **Saathi Card** shared via WhatsApp with `"पोहोचल्याचं कळवा"`.
4. **Visual:** Large text + high contrast + spoken route guidance via browser Web Speech API.
5. **Community Report:** Submit a barrier (e.g., `"Blocked ramp"`) → badge honestly updates **`UNKNOWN` → `REPORTED`** with timestamp (never `VERIFIED` without inspection).

## Honest Boundaries (Keep Clear in Q&A)
- No live city bus GPS or Uber/Rapido price scraping (official deep-link handoffs only).
- Official Smart City PDF timetable is dated `15/08/2022` — verify at stop.
- Local barrier reports are stored on-device for the prototype and require independent verification before becoming `VERIFIED`.
- No database, login, payment, booking, or bike taxis.
