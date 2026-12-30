from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

PlanStatus = Literal["OK", "BACKUP_ONLY", "TIGHT", "TOO_LATE"]
MainMode = Literal["BUS", "AUTO"]
StepType = Literal["WALK", "BUS", "AUTO"]
StepLabel = Literal["TIMETABLE", "ESTIMATE", "UNKNOWN"]
WarningCode = Literal[
    "BACKUP_OVER_BUDGET",
    "SHORT_MARGIN",
    "SHORT_WAIT",
    "LESS_WALKING_AUTO",
]


class PlaceDto(BaseModel):
    id: str
    en: str
    mr: str


class LocalizedTextDto(BaseModel):
    en: str
    mr: str


class ErrorBody(BaseModel):
    code: str
    message: str


class ApiErrorResponse(BaseModel):
    error: ErrorBody


class ParseRequest(BaseModel):
    text: str


class ParseResponse(BaseModel):
    from_id: str | None = Field(default=None, alias="from")
    to_id: str | None = Field(default=None, alias="to")
    arriveBy: str | None = None
    lessWalking: bool = False
    maxFare: int | None = None
    missing: list[str] = Field(default_factory=list)
    source: Literal["gemini", "fallback"]
    wheelchairMode: bool = False
    avoidStairs: bool = False
    fewerTransfers: bool = False
    visualAssistance: bool = False
    hearingAssistance: bool = False
    stopNeed: str | None = None
    stopArea: str | None = None

    model_config = {"populate_by_name": True}


class PlanRequest(BaseModel):
    from_id: str = Field(alias="from")
    to_id: str = Field(alias="to")
    arriveBy: str
    now: str | None = None
    lessWalking: bool = False
    maxFare: int | None = None
    wheelchairMode: bool = False
    avoidStairs: bool = False
    fewerTransfers: bool = False
    visualAssistance: bool = False
    hearingAssistance: bool = False
    stopNeed: str | None = None
    stopArea: str | None = None

    model_config = {"populate_by_name": True}


BarrierStatus = Literal["VERIFIED", "REPORTED", "UNKNOWN", "INACCESSIBLE"]


class AccessibilityReportDto(BaseModel):
    overallStatus: BarrierStatus = "UNKNOWN"
    stepFree: BarrierStatus = "UNKNOWN"
    stairs: BarrierStatus = "UNKNOWN"
    ramp: BarrierStatus = "UNKNOWN"
    slope: BarrierStatus = "UNKNOWN"
    boarding: BarrierStatus = "UNKNOWN"
    crossing: BarrierStatus = "UNKNOWN"
    surface: BarrierStatus = "UNKNOWN"
    note: str


class PlanStepDto(BaseModel):
    type: StepType
    minutes: int
    label: StepLabel
    title: LocalizedTextDto
    note: LocalizedTextDto | None = None


class MainPlanDto(BaseModel):
    mode: MainMode
    fareRs: int
    steps: list[PlanStepDto]


class BackupPlanDto(BaseModel):
    mode: Literal["AUTO"] = "AUTO"
    fareRs: int
    findMin: int
    rideMin: int
    label: StepLabel


class CoordPointDto(BaseModel):
    lat: float
    lng: float


class MapCoordsDto(BaseModel):
    origin: CoordPointDto
    stop: CoordPointDto | None = None
    destination: CoordPointDto


class MapLinksDto(BaseModel):
    googleMapsUrl: str
    walkToStopUrl: str | None = None
    backupMapsUrl: str | None = None
    coords: MapCoordsDto | None = None


class PlanResponse(BaseModel):
    status: PlanStatus
    sample: bool
    checkedAt: str
    from_place: PlaceDto = Field(alias="from")
    to_place: PlaceDto = Field(alias="to")
    arriveBy: str
    leaveBy: str
    switchAt: str | None = None
    earliestArrival: str | None = None
    main: MainPlanDto
    backup: BackupPlanDto | None = None
    warnings: list[WarningCode] = Field(default_factory=list)
    map: MapLinksDto | None = None
    totalWalkMinutes: int = 0
    transfers: int = 0
    accessibility: AccessibilityReportDto | None = None
    accessibilityNote: str | None = None

    model_config = {"populate_by_name": True}


class CardResponse(BaseModel):
    title: str
    lines: list[str]
    switchLine: str | None = None
    sample: bool
    sampleNote: str | None = None
    shareText: str
    source: Literal["gemini", "template"]


class AskRequest(BaseModel):
    question: str
    planContext: dict[str, Any] | None = None


class AskResponse(BaseModel):
    answer: str
    matchedRoutes: list[str] = Field(default_factory=list)
    source: Literal["gemini", "fallback"]
    timetableDate: str = "2022-08-15"
