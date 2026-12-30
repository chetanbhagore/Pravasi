from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app import config
from app.ask import answer_question, load_pdf_timetable
from app.card import build_card
from app.data import CorridorRepository, load_corridor
from app.parse import parse_trip_text
from app.planner import compute_plan
from app.schemas import (
    ApiErrorResponse,
    AskRequest,
    AskResponse,
    CardResponse,
    ErrorBody,
    ParseRequest,
    ParseResponse,
    PlaceDto,
    PlanRequest,
    PlanResponse,
)

IST = timezone(timedelta(hours=5, minutes=30))


class ApiError(Exception):
    def __init__(self, status_code: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


def _error_response(status_code: int, code: str, message: str) -> JSONResponse:
    body = ApiErrorResponse(error=ErrorBody(code=code, message=message))
    return JSONResponse(status_code=status_code, content=body.model_dump())


def _current_ist_hhmm() -> str:
    return datetime.now(IST).strftime("%H:%M")


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.corridor = load_corridor(config.DATA_PATH)
    yield


app = FastAPI(title="Unified Mobility API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


def get_corridor(request: Request) -> CorridorRepository:
    repo = getattr(request.app.state, "corridor", None)
    if repo is None:
        repo = load_corridor(config.DATA_PATH)
        request.app.state.corridor = repo
    return repo


def _run_plan(req: PlanRequest, corridor: CorridorRepository):
    now_value = req.now.strip() if req.now and req.now.strip() else _current_ist_hhmm()
    try:
        return compute_plan(
            corridor,
            from_id=req.from_id,
            to_id=req.to_id,
            arrive_by=req.arriveBy,
            now=now_value,
            less_walking=req.lessWalking,
            max_fare=req.maxFare,
            wheelchair_mode=req.wheelchairMode,
            avoid_stairs=req.avoidStairs,
            fewer_transfers=req.fewerTransfers,
            visual_assistance=req.visualAssistance,
            hearing_assistance=req.hearingAssistance,
        )
    except LookupError as exc:
        if str(exc) == "UNKNOWN_PLACE":
            raise ApiError(400, "UNKNOWN_PLACE", "Choose a place from the list.") from exc
        raise ApiError(400, "NO_ROUTE", "No route found between the selected places.") from exc
    except ValueError as exc:
        raise ApiError(400, "INVALID_INPUT", str(exc)) from exc


@app.exception_handler(ApiError)
async def handle_api_error(_request: Request, exc: ApiError) -> JSONResponse:
    return _error_response(exc.status_code, exc.code, exc.message)


@app.exception_handler(RequestValidationError)
async def handle_validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
    first = exc.errors()[0] if exc.errors() else None
    if first:
        loc = ".".join(str(part) for part in first.get("loc", []) if part != "body")
        msg = f"{loc}: {first.get('msg', 'Invalid request.')}" if loc else first.get("msg", "Invalid request.")
    else:
        msg = "Invalid request."
    return _error_response(400, "INVALID_INPUT", msg)


@app.exception_handler(StarletteHTTPException)
async def handle_http_exception(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
    code = "INVALID_INPUT" if exc.status_code < 500 else "INTERNAL"
    return _error_response(exc.status_code, code, str(exc.detail))


@app.exception_handler(Exception)
async def handle_generic_error(_request: Request, _exc: Exception) -> JSONResponse:
    return _error_response(500, "INTERNAL", "Something went wrong.")


@app.get("/health")
def health() -> dict[str, bool]:
    return {"ok": True}


@app.get("/api/places", response_model=list[PlaceDto])
def get_places(corridor: CorridorRepository = Depends(get_corridor)) -> list[PlaceDto]:
    return [PlaceDto(id=p.id, en=p.en, mr=p.mr) for p in corridor.list_places()]


@app.get("/api/smart-city-routes")
def get_smart_city_routes():
    return load_pdf_timetable()


@app.post("/api/ask", response_model=AskResponse)
def post_ask(req: AskRequest) -> AskResponse:
    try:
        return answer_question(req)
    except ValueError as exc:
        raise ApiError(400, "INVALID_INPUT", str(exc)) from exc


@app.post("/api/parse", response_model=ParseResponse)
def post_parse(
    req: ParseRequest,
    corridor: CorridorRepository = Depends(get_corridor),
) -> ParseResponse:
    try:
        return parse_trip_text(req.text, corridor)
    except ValueError as exc:
        raise ApiError(400, "INVALID_INPUT", str(exc)) from exc


@app.post("/api/plan", response_model=PlanResponse)
def post_plan(
    req: PlanRequest,
    corridor: CorridorRepository = Depends(get_corridor),
) -> PlanResponse:
    plan, _ = _run_plan(req, corridor)
    return plan


@app.post("/api/card", response_model=CardResponse)
def post_card(
    req: PlanRequest,
    corridor: CorridorRepository = Depends(get_corridor),
) -> CardResponse:
    plan, route = _run_plan(req, corridor)
    return build_card(plan, route)
