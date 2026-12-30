from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app import config
from app.data import CorridorRepository, load_corridor
from app.schemas import ApiErrorResponse, ErrorBody, PlaceDto


class ApiError(Exception):
    def __init__(self, status_code: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


def _error_response(status_code: int, code: str, message: str) -> JSONResponse:
    body = ApiErrorResponse(error=ErrorBody(code=code, message=message))
    return JSONResponse(status_code=status_code, content=body.model_dump())


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.corridor = load_corridor(config.DATA_PATH)
    yield


app = FastAPI(title="Unified Mobility API", version="1.0.0", lifespan=lifespan)


def get_corridor(request: Request) -> CorridorRepository:
    repo = getattr(request.app.state, "corridor", None)
    if repo is None:
        repo = load_corridor(config.DATA_PATH)
        request.app.state.corridor = repo
    return repo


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


@app.get("/api/places", response_model=list[PlaceDto])
def get_places(corridor: CorridorRepository = Depends(get_corridor)) -> list[PlaceDto]:
    return [PlaceDto(id=p.id, en=p.en, mr=p.mr) for p in corridor.list_places()]
