from pydantic import BaseModel


class PlaceDto(BaseModel):
    id: str
    en: str
    mr: str


class ErrorBody(BaseModel):
    code: str
    message: str


class ApiErrorResponse(BaseModel):
    error: ErrorBody
