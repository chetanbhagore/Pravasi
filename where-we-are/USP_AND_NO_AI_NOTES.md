# USP & Zero-AI Voice/Agent Notes

**Saved:** 2026-12-30 (Session 1 summary)

## 1. Drafted USP

- **Pitch line:** *Other apps show you a route. We help you finish the journey.*
- **Tagline:** *Don’t just find a route. Reach for sure. (नक्की पोहोचा)*

### The 4 Pillars vs. Existing Apps
1. **Pakka Plan (Pre-computed "Stop Waiting" Switch Rule)**  
   Existing apps force the rider to re-search *after* a bus fails. We compute the exact switch deadline before leaving:
   $$\text{Stop waiting at} = \min(\text{latestBusBoard},\ \text{latestAutoStart})$$
   Sample (arrive `10:00`, margin `10 min`, bus+walk `40 min`, auto `25+5 min`): **Stop waiting at `09:10`, take an auto by `09:20`.**
2. **Saathi Mode (Assisted Marathi WhatsApp Card)**  
   Existing apps assume the traveller operates the smartphone (*Uber for Seniors* only covers Uber cabs). A family member plans the multimodal trip and shares a large-text Marathi card with landmarks and a 1-tap **"मी पोहोचले / पोहोचल्याचं कळवा"** WhatsApp reply.
3. **Honest Labels (Zero Fake Precision)**  
   Every step carries `TIMETABLE`, `ESTIMATE`, or `UNKNOWN` + `checkedAt` date. Sample data is clearly marked.
4. **Hyperlocal Tier-2/3 Ground Truth**  
   Share-auto stands, side of road, landmarks, shelter/steps/lighting—details missing for smaller corridors in Chhatrapati Sambhajinagar.

### Competitor Summary
- **Google Maps:** Has Hindi *Ask Maps* + live transit → chat/voice and maps are **not** our USP.
- **Chalo & Majhi Smart Bus:** Operate/list live tracking & timetables in the city → live bus tracking is **not** our USP.
- **Uber & Rapido:** Uber pilots *Connected Journeys* (Delhi) and *Uber for Seniors*; Rapido bike taxis face permit deadline (31 Jan 2027); Uber API terms block price comparison.
- **Tummoc / Namma Yatri / Aapli ST:** Existing multimodal/state players; link/coexist rather than compete head-on.
- **Local evidence:** Auto strike day (23 Nov 2026) pushed city bus ridership to ~67,000 (vs. usual ~25,000–30,000).

## 2. Zero-AI Voice Control & "Agent" Feasibility (<45 min, No LLM)

| Capability in PS | Zero-AI Replacement | Time | Notes / Caveats |
| :--- | :--- | :--- | :--- |
| Voice input / TTS | Browser Web Speech API (`SpeechRecognition` / `speechSynthesis`, `en-IN`, `hi-IN`, `mr-IN`) | ~15 min | Chrome/Android + internet needed; noisy `mr-IN` can be flaky → keep 1-tap sample chips |
| NL search & preference extraction | Deterministic regex + alias dictionary + keyword slot-filler (`/api/parse` fallback) | ~20 min | Extracts `from`, `to`, `arriveBy`, `lessWalking`, `maxFare` reliably for scoped corridor |
| Explanations & Marathi card | Parameterized Marathi templates with Python number substitution (`/api/card` template) | ~10 min | Zero hallucination risk; digits converted to Devanagari |

### Honest Trade-offs
- **Misses:** Unscripted, messy multi-clause phrasing or unseen landmarks outside the dictionary.
- **Judging check:** Blueprint mentions a potential Gemini API award—if required, keep the deterministic path as the core fallback and add the thin Gemini REST call (`gemini-3.8-flash`) only for `/parse` and `/card` wording (~20–30 min, not 4 hours).
