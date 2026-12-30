from __future__ import annotations

import json
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

StepLabel = Literal["TIMETABLE", "ESTIMATE", "UNKNOWN"]


class LocalizedText(BaseModel):
    model_config = ConfigDict(extra="forbid")

    en: str = Field(min_length=1)
    mr: str = Field(min_length=1)


class PlaceRecord(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1)
    en: str = Field(min_length=1)
    mr: str = Field(min_length=1)
    aliases: list[str] = Field(default_factory=list)
    lat: float | None = None
    lng: float | None = None


class BusLeg(BaseModel):
    model_config = ConfigDict(extra="forbid")

    routeNo: str = Field(min_length=1)
    headwayMin: int = Field(gt=0)
    walkToStopMin: int = Field(gt=0)
    rideMin: int = Field(gt=0)
    walkFromStopMin: int = Field(gt=0)
    fareRs: int = Field(ge=0)
    boardStop: LocalizedText
    landmark: LocalizedText
    alightStop: LocalizedText
    label: StepLabel


class AutoLeg(BaseModel):
    model_config = ConfigDict(extra="forbid")

    findMin: int = Field(gt=0)
    rideMin: int = Field(gt=0)
    fareRs: int = Field(ge=0)
    label: StepLabel


class RouteRecord(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    from_id: str = Field(alias="from", min_length=1)
    to_id: str = Field(alias="to", min_length=1)
    bus: BusLeg
    auto: AutoLeg


class CorridorData(BaseModel):
    model_config = ConfigDict(extra="forbid")

    sample: bool
    checkedAt: str = Field(min_length=1)
    places: list[PlaceRecord] = Field(min_length=1)
    routes: list[RouteRecord] = Field(min_length=1)

    @model_validator(mode="after")
    def validate_references(self) -> CorridorData:
        place_ids: set[str] = set()
        for place in self.places:
            if place.id in place_ids:
                raise ValueError(f"Duplicate place id: '{place.id}'")
            place_ids.add(place.id)

        seen_pairs: set[tuple[str, str]] = set()
        for idx, route in enumerate(self.routes):
            if route.from_id not in place_ids:
                raise ValueError(f"routes[{idx}].from references unknown place '{route.from_id}'")
            if route.to_id not in place_ids:
                raise ValueError(f"routes[{idx}].to references unknown place '{route.to_id}'")
            if route.from_id == route.to_id:
                raise ValueError(f"routes[{idx}] has same 'from' and 'to' place '{route.from_id}'")
            pair = (route.from_id, route.to_id)
            if pair in seen_pairs:
                raise ValueError(f"Duplicate route for '{route.from_id}' -> '{route.to_id}'")
            seen_pairs.add(pair)
        return self


class CorridorRepository:
    def __init__(self, data: CorridorData) -> None:
        self.data = data
        self._places_by_id: dict[str, PlaceRecord] = {p.id: p for p in data.places}
        self._routes_by_pair: dict[tuple[str, str], RouteRecord] = {
            (r.from_id, r.to_id): r for r in data.routes
        }

    @property
    def sample(self) -> bool:
        return self.data.sample

    @property
    def checked_at(self) -> str:
        return self.data.checkedAt

    def list_places(self) -> list[PlaceRecord]:
        return list(self.data.places)

    def get_place(self, place_id: str) -> PlaceRecord | None:
        return self._places_by_id.get(place_id)

    def get_route(self, from_id: str, to_id: str) -> RouteRecord | None:
        return self._routes_by_pair.get((from_id, to_id))


def _format_validation_error(exc: ValidationError) -> str:
    parts: list[str] = []
    for err in exc.errors():
        loc = ".".join(str(item) for item in err.get("loc", [])) or "root"
        parts.append(f"{loc}: {err.get('msg', 'invalid value')}")
    return "; ".join(parts)


def load_corridor(path: Path) -> CorridorRepository:
    if not path.exists():
        raise ValueError(f"Corridor data file not found: {path}")
    try:
        raw_text = path.read_text(encoding="utf-8-sig")
        payload = json.loads(raw_text)
    except OSError as exc:
        raise ValueError(f"Failed to read corridor data file '{path}': {exc}") from exc
    except json.JSONDecodeError as exc:
        raise ValueError(f"Invalid JSON in corridor data file '{path}': {exc}") from exc

    try:
        corridor = CorridorData.model_validate(payload)
    except ValidationError as exc:
        raise ValueError(f"Invalid corridor data in '{path}': {_format_validation_error(exc)}") from exc

    return CorridorRepository(corridor)
