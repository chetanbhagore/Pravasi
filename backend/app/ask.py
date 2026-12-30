from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Callable

from app import config, gemini
from app.schemas import AskRequest, AskResponse

_PDF_PATH = Path(config.BASE_DIR) / "data" / "smart_city_routes_2022.json"

SYSTEM_PROMPT = (
    "You are Pravasi's transit advisor for Chhatrapati Sambhajinagar.\n"
    "Answer the user's question in 2 to 4 crisp, helpful sentences in the SAME language they asked "
    "(Marathi, Hindi, or English).\n"
    "Use ONLY the official Smart City Bus timetable JSON (dated 15/08/2022) and the active trip plan provided below.\n"
    "Never invent bus numbers, departure times, live GPS positions, or Uber/Rapido live prices.\n"
    "If mentioning timetable timings, note briefly that the PDF timetable is from 15/08/2022 so verify at the stop.\n"
    "Also return matchedRoutes as the list of routeNo strings relevant to your answer (empty list if none)."
)

ASK_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "answer": {"type": "string"},
        "matchedRoutes": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["answer", "matchedRoutes"],
}


def load_pdf_timetable() -> dict[str, Any]:
    return json.loads(_PDF_PATH.read_text(encoding="utf-8"))


def match_routes_locally(question: str, timetable: dict[str, Any]) -> list[dict[str, Any]]:
    q = question.strip().lower()
    if not q:
        return []
    matches: list[dict[str, Any]] = []
    for rt in timetable.get("routes", []):
        haystack = " ".join(
            [
                f"route {rt['routeNo']}",
                rt["routeNo"],
                rt["from"],
                rt["to"],
                *rt.get("stops", []),
                *rt.get("placeIds", []),
            ]
        ).lower()
        # Match route number directly or any meaningful token
        tokens = [t for t in q.replace(",", " ").replace("?", " ").split() if len(t) >= 2 or t.isdigit()]
        if any(tok in haystack for tok in tokens):
            matches.append(rt)
    return matches[:4]


def _fallback_answer(question: str, timetable: dict[str, Any]) -> AskResponse:
    matches = match_routes_locally(question, timetable)
    if matches:
        lines = [
            f"Route {rt['routeNo']} ({rt['from']} ↔ {rt['to']}): first {rt['firstBus']}, last {rt['lastBus']}, ~every {rt['headwayMin']} min."
            for rt in matches[:3]
        ]
        return AskResponse(
            answer="From the Smart City Bus timetable (15/08/2022): " + " ".join(lines) + " Verify at the stop before boarding.",
            matchedRoutes=[rt["routeNo"] for rt in matches[:3]],
            source="fallback",
            timetableDate=timetable.get("checkedAt", "2022-08-15"),
        )
    return AskResponse(
        answer=(
            "I could not match a specific route from the 15/08/2022 Smart City Bus timetable. "
            "Try asking with a stop name (e.g., Airport, Bibi Ka Maqbara, Waluj, BAMU, CIDCO, Route 36)."
        ),
        matchedRoutes=[],
        source="fallback",
        timetableDate=timetable.get("checkedAt", "2022-08-15"),
    )


def answer_question(
    req: AskRequest,
    gemini_fn: Callable[..., dict[str, Any] | None] = gemini.generate_json,
) -> AskResponse:
    question = req.question.strip()
    if not question:
        raise ValueError("Please enter a question.")
    if len(question) > config.MAX_INPUT_CHARS:
        raise ValueError(f"Question must be {config.MAX_INPUT_CHARS} characters or fewer.")

    timetable = load_pdf_timetable()
    compact_routes = [
        {
            "routeNo": rt["routeNo"],
            "from": rt["from"],
            "to": rt["to"],
            "headwayMin": rt["headwayMin"],
            "firstBus": rt["firstBus"],
            "lastBus": rt["lastBus"],
            "stops": rt["stops"],
        }
        for rt in timetable.get("routes", [])
    ]

    context_payload = {
        "question": question,
        "timetableDate": timetable.get("checkedAt", "2022-08-15"),
        "dayPassRs": 80,
        "passes": timetable.get("passes", []),
        "officialBusRoutes": compact_routes,
        "activePlan": req.planContext,
    }
    user_input = json.dumps(context_payload, ensure_ascii=False)

    raw = gemini_fn(
        purpose="ask",
        cache_key=user_input,
        system_prompt=SYSTEM_PROMPT,
        user_input=user_input,
        response_schema=ASK_SCHEMA,
    )
    if raw is not None and isinstance(raw.get("answer"), str) and raw["answer"].strip():
        valid_nos = {rt["routeNo"] for rt in compact_routes}
        raw_routes = raw.get("matchedRoutes") or []
        matched = [
            str(r) for r in raw_routes if isinstance(r, (str, int)) and str(r) in valid_nos
        ]
        return AskResponse(
            answer=raw["answer"].strip(),
            matchedRoutes=matched,
            source="gemini",
            timetableDate=timetable.get("checkedAt", "2022-08-15"),
        )

    return _fallback_answer(question, timetable)
