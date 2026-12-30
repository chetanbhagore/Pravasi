# Aditya's prompts (paste one at a time)

Start every session with:
> Read AGENTS.md, frontend/AGENTS.md, docs/PRODUCT.md and docs/API_CONTRACT.md. Edit only frontend/.

## F1 Setup
> Create a Vite React app in frontend/ and keep mocks/. Add the colour and type tokens,
> the /api proxy, src/api.js with getPlaces, parse, plan, card, and the VITE_USE_MOCKS switch.
> getPlaces and parse need small inline mocks using the examples in the contract.
> Done when: npm run dev shows the app name using Mukta, with mocks on.

## F2 Plan screen
> Build F1 from PRODUCT.md: text box, "Fill details" button, then editable from, to, arrive by,
> less walking, max fare, demo time, then "Show plan". Highlight fields listed in missing.
> Include loading and error states. Keep what the user typed after an error.
> Done when: it works with mocks at 360 px width.

## F3 Result
> Build the result view. Order: status message, switch time, route line with the yellow fork,
> labels and checked date, fares, warnings, "Make card". Show a sample-data notice when sample is true.
> Handle all four statuses; test with plan-ok.json and plan-too-late.json.
> Done when: a stranger can say what to do if the bus does not come.

## F4 Join the backend (with Chetan)
> Turn mocks off. Compare real responses with the contract and fix only frontend mistakes.
> List any backend mismatch for Chetan instead of working around it.
> Done when: parse and plan work end to end.

## F5 Card page
> Build /card. Read the card JSON from the URL fragment with decodeURIComponent; never use btoa
> (it fails on Marathi). Large Marathi lines, yellow switch line, sample note, and a
> "पोहोचल्याचं कळवा" button opening https://wa.me/?text= with the encoded message
> "मी सुखरूप पोहोचलो आहे." A broken or empty link shows a plain message.
> Done when: card.json renders and a bad link does not crash.

## F6 Share
> "Make card" calls /api/card, opens a preview, and "Send on WhatsApp" opens wa.me with
> shareText plus the /card link built from window.location.origin.
> Done when: opened by network IP with --host, the card loads on a second phone.

## F7 Polish
> Check 360 px layout, keyboard focus, contrast and all error states. Fix only what you find.
