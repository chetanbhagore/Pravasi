from __future__ import annotations

import json
import re
from typing import Any, Callable

from app import gemini
from app.data import RouteRecord
from app.planner import to_devanagari
from app.schemas import CardResponse, PlanResponse

CARD_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "lines": {"type": "array", "items": {"type": "string"}, "maxItems": 6},
        "switchLine": {"type": ["string", "null"]},
    },
    "required": ["lines", "switchLine"],
}

DIGIT_RE = re.compile(r"[0-9०-९]")
PLACEHOLDER_RE = re.compile(r"\{\{([a-zA-Z0-9_]+)\}\}")

BUS_PLACEHOLDERS = frozenset(
    {"to", "leaveBy", "stop", "landmark", "routeNo", "switchAt", "alight", "autoFare"}
)
AUTO_PLACEHOLDERS = frozenset({"to", "leaveBy", "autoFare", "earliestArrival"})

DEVANAGARI_INDEX = ("१", "२", "३", "४", "५", "६")
SAMPLE_NOTE_MR = "ही नमुना माहिती आहे."

SYSTEM_PROMPT = (
    "Write short, respectful, simple Marathi instructions for an elderly traveller.\n"
    "One action per line, at most 6 lines, plus one switchLine for the backup.\n"
    "Write every name, time, route number and amount as the placeholder given. Never write digits.\n"
    "Use only the steps in the input. Add no advice, promises or facts."
)


def _substitute(template: str, values: dict[str, str]) -> str:
    return PLACEHOLDER_RE.sub(lambda m: values[m.group(1)], template)


def _validate_and_render_gemini(
    raw: dict[str, Any],
    plan: PlanResponse,
    values: dict[str, str],
) -> tuple[list[str], str | None] | None:
    lines = raw.get("lines")
    switch_line = raw.get("switchLine")

    if not isinstance(lines, list) or not (1 <= len(lines) <= 6):
        return None
    if not all(isinstance(line, str) and line.strip() for line in lines):
        return None
    if switch_line is not None and (not isinstance(switch_line, str) or not switch_line.strip()):
        return None

    is_bus = plan.main.mode == "BUS"
    allowed = BUS_PLACEHOLDERS if is_bus else AUTO_PLACEHOLDERS

    all_templates = list(lines) + ([switch_line] if switch_line is not None else [])
    for text in all_templates:
        # Reject any raw digit (ASCII or Devanagari) before substitution
        if DIGIT_RE.search(text):
            return None
        # Reject any unknown placeholder
        for ph in PLACEHOLDER_RE.findall(text):
            if ph not in allowed or ph not in values:
                return None

    joined_lines = "\n".join(lines)
    if is_bus:
        if switch_line is None or "{{switchAt}}" not in switch_line:
            return None
        if "{{leaveBy}}" not in joined_lines or "{{routeNo}}" not in joined_lines:
            return None
    else:
        if switch_line is not None:
            return None
        if plan.status == "TOO_LATE" and "उशीर" not in joined_lines:
            return None

    rendered_lines = [_substitute(line.strip(), values) for line in lines]
    rendered_switch = _substitute(switch_line.strip(), values) if switch_line is not None else None

    for rendered in rendered_lines + ([rendered_switch] if rendered_switch is not None else []):
        if "{{" in rendered or "}}" in rendered:
            return None

    return rendered_lines, rendered_switch


def _build_template_card(plan: PlanResponse, values: dict[str, str]) -> tuple[list[str], str | None]:
    if plan.main.mode == "BUS":
        lines = [
            f"{values['leaveBy']} वाजता घरून निघा.",
            f"चालत {values['stop']} थांब्यावर जा. खूण: {values['landmark']}.",
            f"बस क्रमांक {values['routeNo']} ची वाट पाहा.",
            f"{values['alight']} येथे उतरा आणि {values['to']}कडे चालत जा.",
        ]
        switch_line = (
            f"{values['switchAt']} वाजेपर्यंत बस आली नाही, तर रिक्षा घ्या. "
            f"अंदाजे भाडे ₹{values['autoFare']}."
        )
        return lines, switch_line

    if plan.status == "TOO_LATE":
        earliest = values.get("earliestArrival", "")
        lines = [
            f"{values['to']} येथे वेळेवर पोहोचणे शक्य नाही, उशीर होईल.",
            f"आत्ताच रिक्षा घेतल्यास सर्वात लवकर {earliest} वाजता पोहोचाल. अंदाजे भाडे ₹{values['autoFare']}.",
        ]
        return lines, None

    if plan.status == "TIGHT":
        lines = [
            f"आत्ताच रिक्षा घ्या आणि {values['to']} येथे जा. अंदाजे भाडे ₹{values['autoFare']}.",
            "हातात खूप कमी वेळ शिल्लक आहे.",
        ]
        return lines, None

    lines = [
        f"आत्ताच रिक्षा घ्या आणि {values['to']} येथे जा. अंदाजे भाडे ₹{values['autoFare']}.",
    ]
    return lines, None


def _build_share_text(
    title: str,
    lines: list[str],
    switch_line: str | None,
    sample: bool,
) -> str:
    parts = [title]
    for idx, line in enumerate(lines):
        num = DEVANAGARI_INDEX[idx] if idx < len(DEVANAGARI_INDEX) else to_devanagari(idx + 1)
        parts.append(f"{num}. {line}")
    if switch_line:
        parts.append(f"⚠️ {switch_line}")
    if sample:
        parts.append(f"({SAMPLE_NOTE_MR[:-1]})")
    return "\n".join(parts)


def build_card(
    plan: PlanResponse,
    route: RouteRecord,
    gemini_fn: Callable[..., dict[str, Any] | None] = gemini.generate_json,
) -> CardResponse:
    arrive_mr = to_devanagari(plan.arriveBy)
    title = f"{plan.to_place.mr}ला {arrive_mr} पर्यंत पोहोचा"

    if plan.main.mode == "BUS":
        values = {
            "to": plan.to_place.mr,
            "leaveBy": to_devanagari(plan.leaveBy),
            "stop": route.bus.boardStop.mr,
            "landmark": route.bus.landmark.mr,
            "routeNo": route.bus.routeNo,
            "switchAt": to_devanagari(plan.switchAt or ""),
            "alight": route.bus.alightStop.mr,
            "autoFare": to_devanagari(route.auto.fareRs),
        }
        placeholders = sorted(BUS_PLACEHOLDERS)
    else:
        values = {
            "to": plan.to_place.mr,
            "leaveBy": to_devanagari(plan.leaveBy),
            "autoFare": to_devanagari(route.auto.fareRs),
        }
        if plan.earliestArrival:
            values["earliestArrival"] = to_devanagari(plan.earliestArrival)
        placeholders = sorted(values.keys())

    prompt_input = json.dumps(
        {
            "status": plan.status,
            "mode": plan.main.mode,
            "steps": [step.type for step in plan.main.steps],
            "availablePlaceholders": [f"{{{{{name}}}}}" for name in placeholders],
        },
        ensure_ascii=False,
    )

    raw = gemini_fn(
        purpose="card",
        cache_key=prompt_input,
        system_prompt=SYSTEM_PROMPT,
        user_input=prompt_input,
        response_schema=CARD_SCHEMA,
    )

    source: str = "template"
    rendered: tuple[list[str], str | None] | None = None
    if raw is not None:
        rendered = _validate_and_render_gemini(raw, plan, values)
        if rendered is not None:
            source = "gemini"

    if rendered is None:
        rendered = _build_template_card(plan, values)
        source = "template"

    lines, switch_line = rendered
    sample_note = SAMPLE_NOTE_MR if plan.sample else None
    share_text = _build_share_text(title, lines, switch_line, plan.sample)

    return CardResponse(
        title=title,
        lines=lines,
        switchLine=switch_line,
        sample=plan.sample,
        sampleNote=sample_note,
        shareText=share_text,
        source=source,  # type: ignore[arg-type]
    )
