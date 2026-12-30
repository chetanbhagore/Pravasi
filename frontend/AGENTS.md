# Frontend rules (Aditya)

Stack: React + Vite, plain JavaScript, plain CSS. No UI kit, state library or router library
(check location.pathname for /card).
API calls live only in src/api.js. VITE_USE_MOCKS=true serves files from mocks/.
Vite proxies /api to http://localhost:8080.
Never calculate a time or fare in the browser.

## Design
Feel: a clear bus-stop sign, calm and readable. Mobile first at 360 px.
Colours: ink #14213D, white #FFFFFF, bus green #0B6E4F (actions),
signal yellow #FFC400 (only for the stop-waiting moment), slate #5B6472, red #B3261E (too late).
Type: "Mukta" from Google Fonts (Latin + Devanagari), fallback sans-serif.
Body 18px, card text 22px, switch time 48px bold.
Signature element: the journey is one vertical route line with stops; at the switch time
the line forks to the auto in yellow. Keep everything else plain.
Buttons at least 48px tall, visible focus, contrast checked.
Copy: short and plain. Buttons say what happens: "Show plan", "Make card", "Send on WhatsApp".
