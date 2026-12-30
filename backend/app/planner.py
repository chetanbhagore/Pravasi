from __future__ import annotations

import re
from urllib.parse import quote

from app.data import CorridorRepository, PlaceRecord, RouteRecord
from app.schemas import (
    AccessibilityReportDto,
    BackupPlanDto,
    CoordPointDto,
    LocalizedTextDto,
    MainPlanDto,
    MapCoordsDto,
    MapLinksDto,
    PlaceDto,
    PlanResponse,
    PlanStatus,
    PlanStepDto,
    WarningCode,
)

CITY_SUFFIX = "Chhatrapati Sambhajinagar"

MARGIN_MIN = 10
LESS_WALKING_THRESHOLD_MIN = 15

TIME_RE = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)$")
DEVANAGARI_DIGITS = str.maketrans("0123456789", "०१२३४५६७८९")
ASCII_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")


def to_devanagari(value: str | int) -> str:
    return str(value).translate(DEVANAGARI_DIGITS)


def to_ascii_digits(value: str) -> str:
    return value.translate(ASCII_DIGITS)


def parse_hhmm(value: str) -> int:
    match = TIME_RE.match(value.strip())
    if not match:
        raise ValueError(f"Time must be HH:mm (24-hour), got '{value}'.")
    hours = int(match.group(1))
    minutes = int(match.group(2))
    return hours * 60 + minutes


def format_hhmm(total_minutes: int) -> str:
    wrapped = total_minutes % (24 * 60)
    hours, minutes = divmod(wrapped, 60)
    return f"{hours:02d}:{minutes:02d}"


def _capitalize_first(text: str) -> str:
    return text[:1].upper() + text[1:] if text else text


def _mr_destination_walk_title(place_mr: str) -> str:
    return f"{place_mr}पर्यंत चालत जा"


def _en_destination_walk_title(place_en: str) -> str:
    if place_en.lower() == "railway station":
        return "Walk to the station"
    return f"Walk to {place_en}"


def _mr_board_walk_title(stop_mr: str) -> str:
    if stop_mr.endswith("चौक"):
        return f"{stop_mr[:-1]}कापर्यंत चालत जा"
    return f"{stop_mr}पर्यंत चालत जा"


def _mr_alight_note(stop_mr: str) -> str:
    if stop_mr.endswith("थांबा"):
        return f"{stop_mr[:-1]}्यावर उतरा"
    return f"{stop_mr}वर उतरा"


def _build_bus_steps(route: RouteRecord, to_place: PlaceDto) -> list[PlanStepDto]:
    bus = route.bus
    headway_mr = to_devanagari(bus.headwayMin)
    return [
        PlanStepDto(
            type="WALK",
            minutes=bus.walkToStopMin,
            label="ESTIMATE",
            title=LocalizedTextDto(
                en=f"Walk to {bus.boardStop.en}",
                mr=_mr_board_walk_title(bus.boardStop.mr),
            ),
            note=LocalizedTextDto(
                en=_capitalize_first(bus.landmark.en),
                mr=bus.landmark.mr,
            ),
        ),
        PlanStepDto(
            type="BUS",
            minutes=bus.rideMin,
            label=bus.label,
            title=LocalizedTextDto(
                en=f"Bus {bus.routeNo}, about every {bus.headwayMin} minutes",
                mr=f"बस {bus.routeNo}, साधारण दर {headway_mr} मिनिटांनी",
            ),
            note=LocalizedTextDto(
                en=f"Get down at {bus.alightStop.en}",
                mr=_mr_alight_note(bus.alightStop.mr),
            ),
        ),
        PlanStepDto(
            type="WALK",
            minutes=bus.walkFromStopMin,
            label="ESTIMATE",
            title=LocalizedTextDto(
                en=_en_destination_walk_title(to_place.en),
                mr=_mr_destination_walk_title(
                    "स्टेशन" if to_place.mr == "रेल्वे स्टेशन" else to_place.mr
                ),
            ),
            note=None,
        ),
    ]


def _build_auto_steps(route: RouteRecord) -> list[PlanStepDto]:
    auto = route.auto
    return [
        PlanStepDto(
            type="AUTO",
            minutes=auto.findMin + auto.rideMin,
            label=auto.label,
            title=LocalizedTextDto(
                en="Take an auto now",
                mr="आत्ताच रिक्षा घ्या",
            ),
            note=None,
        )
    ]


def _place_query(place: PlaceRecord) -> str:
    if place.lat is not None and place.lng is not None:
        return f"{place.lat},{place.lng}"
    return f"{place.en}, {CITY_SUFFIX}"


def _maps_dir_url(origin: str, destination: str, travelmode: str) -> str:
    return (
        "https://www.google.com/maps/dir/?api=1"
        f"&origin={quote(origin, safe='')}"
        f"&destination={quote(destination, safe='')}"
        f"&travelmode={quote(travelmode, safe='')}"
    )


def _build_map_links(
    from_rec: PlaceRecord,
    to_rec: PlaceRecord,
    route: RouteRecord,
    *,
    main_is_bus: bool,
) -> MapLinksDto:
    origin_q = _place_query(from_rec)
    dest_q = _place_query(to_rec)
    coords: MapCoordsDto | None = None
    if (
        from_rec.lat is not None
        and from_rec.lng is not None
        and to_rec.lat is not None
        and to_rec.lng is not None
    ):
        stop_pt: CoordPointDto | None = None
        if main_is_bus:
            # Place boarding stop slightly along the A->C path (approx 22% toward destination)
            stop_pt = CoordPointDto(
                lat=round(from_rec.lat + (to_rec.lat - from_rec.lat) * 0.22, 6),
                lng=round(from_rec.lng + (to_rec.lng - from_rec.lng) * 0.22, 6),
            )
        coords = MapCoordsDto(
            origin=CoordPointDto(lat=from_rec.lat, lng=from_rec.lng),
            stop=stop_pt,
            destination=CoordPointDto(lat=to_rec.lat, lng=to_rec.lng),
        )
    if main_is_bus:
        stop_q = f"{route.bus.boardStop.en}, {CITY_SUFFIX}"
        return MapLinksDto(
            googleMapsUrl=_maps_dir_url(origin_q, dest_q, "transit"),
            walkToStopUrl=_maps_dir_url(origin_q, stop_q, "walking"),
            backupMapsUrl=_maps_dir_url(stop_q, dest_q, "driving"),
            coords=coords,
        )
    return MapLinksDto(
        googleMapsUrl=_maps_dir_url(origin_q, dest_q, "driving"),
        walkToStopUrl=None,
        backupMapsUrl=None,
        coords=coords,
    )


def compute_plan(
    corridor: CorridorRepository,
    *,
    from_id: str,
    to_id: str,
    arrive_by: str,
    now: str,
    less_walking: bool = False,
    max_fare: int | None = None,
    wheelchair_mode: bool = False,
    avoid_stairs: bool = False,
    fewer_transfers: bool = False,
    visual_assistance: bool = False,
    hearing_assistance: bool = False,
) -> tuple[PlanResponse, RouteRecord]:
    from_rec = corridor.get_place(from_id)
    to_rec = corridor.get_place(to_id)
    if from_rec is None or to_rec is None:
        raise LookupError("UNKNOWN_PLACE")

    route = corridor.get_route(from_id, to_id)
    if route is None:
        raise LookupError("NO_ROUTE")

    arrive_min = parse_hhmm(arrive_by)
    now_min = parse_hhmm(now)
    if max_fare is not None and max_fare < 0:
        raise ValueError("maxFare cannot be negative.")

    bus = route.bus
    auto = route.auto

    latest_bus_board = arrive_min - bus.rideMin - bus.walkFromStopMin - MARGIN_MIN
    latest_auto_start = arrive_min - auto.findMin - auto.rideMin - MARGIN_MIN
    switch_at_min = min(latest_bus_board, latest_auto_start)
    auto_total_min = auto.findMin + auto.rideMin

    warnings: list[WarningCode] = []
    barrier_requested = wheelchair_mode or avoid_stairs or fewer_transfers
    force_auto = barrier_requested or (
        less_walking and (bus.walkToStopMin + bus.walkFromStopMin > LESS_WALKING_THRESHOLD_MIN)
    )

    status: PlanStatus
    main_is_bus = False
    earliest_arrival: str | None = None

    if not force_auto and (now_min + bus.walkToStopMin <= switch_at_min):
        status = "OK"
        main_is_bus = True
        if now_min + bus.walkToStopMin > switch_at_min - bus.headwayMin:
            warnings.append("SHORT_WAIT")
    elif now_min <= latest_auto_start:
        status = "BACKUP_ONLY"
    elif now_min + auto_total_min <= arrive_min:
        status = "TIGHT"
        warnings.append("SHORT_MARGIN")
    else:
        status = "TOO_LATE"
        earliest_arrival = format_hhmm(now_min + auto_total_min)

    if force_auto:
        warnings.append("LESS_WALKING_AUTO")

    if max_fare is not None and max_fare < auto.fareRs:
        warnings.append("BACKUP_OVER_BUDGET")

    from_dto = PlaceDto(id=from_rec.id, en=from_rec.en, mr=from_rec.mr)
    to_dto = PlaceDto(id=to_rec.id, en=to_rec.en, mr=to_rec.mr)

    if main_is_bus:
        leave_by_min = max(now_min, switch_at_min - bus.headwayMin - bus.walkToStopMin)
        main = MainPlanDto(mode="BUS", fareRs=bus.fareRs, steps=_build_bus_steps(route, to_dto))
        backup = BackupPlanDto(
            mode="AUTO",
            fareRs=auto.fareRs,
            findMin=auto.findMin,
            rideMin=auto.rideMin,
            label=auto.label,
        )
        switch_at_str: str | None = format_hhmm(switch_at_min)
        leave_by_str = format_hhmm(leave_by_min)
        total_walk_min = bus.walkToStopMin + bus.walkFromStopMin
        transfers = 1
    else:
        main = MainPlanDto(mode="AUTO", fareRs=auto.fareRs, steps=_build_auto_steps(route))
        backup = None
        switch_at_str = None
        leave_by_str = format_hhmm(now_min)
        total_walk_min = 0
        transfers = 0

    accessibility_notes: list[str] = []
    if barrier_requested:
        accessibility_notes.append(
            "No verified step-free bus audit exists for this corridor (status: UNKNOWN). "
            "Showing direct auto as the closest zero-transfer, lower-walking option — confirm boarding before travelling."
        )
    if visual_assistance:
        accessibility_notes.append(
            "Visual assistance active: use spoken guidance and high-contrast large text. Stop-level audio crossing cues are UNKNOWN (not verified)."
        )
    if hearing_assistance:
        accessibility_notes.append(
            "Hearing assistance active: text alerts and device vibration (where supported) enabled. Live operator announcements are unavailable."
        )

    accessibility = AccessibilityReportDto(
        overallStatus="UNKNOWN",
        stepFree="UNKNOWN",
        stairs="UNKNOWN",
        ramp="UNKNOWN",
        slope="UNKNOWN",
        boarding="UNKNOWN",
        crossing="UNKNOWN",
        surface="UNKNOWN",
        note=(
            "Physical barrier checks are UNKNOWN for this corridor until field-audited. "
            "Unknown must never be treated as verified."
        ),
    )

    response = PlanResponse(
        status=status,
        sample=corridor.sample,
        checkedAt=corridor.checked_at,
        from_place=from_dto,
        to_place=to_dto,
        arriveBy=format_hhmm(arrive_min),
        leaveBy=leave_by_str,
        switchAt=switch_at_str,
        earliestArrival=earliest_arrival,
        main=main,
        backup=backup,
        warnings=warnings,
        map=_build_map_links(from_rec, to_rec, route, main_is_bus=main_is_bus),
        totalWalkMinutes=total_walk_min,
        transfers=transfers,
        accessibility=accessibility,
        accessibilityNote=" ".join(accessibility_notes) if accessibility_notes else None,
    )
    return response, route
