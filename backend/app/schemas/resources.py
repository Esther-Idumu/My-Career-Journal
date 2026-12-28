from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

Color = Annotated[str, Field(pattern=r"^#[a-fA-F0-9]{6}$")]
Title = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)
]
Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)
]
Nonempty = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
Status = Literal["not_started", "in_progress", "completed", "paused", "cancelled"]
Unit = Literal["days", "weeks", "months"]
Interval = Annotated[int, Field(ge=1, le=365)]


class Payload(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True)


class Patch(Payload):
    version: int = Field(ge=1)

    @model_validator(mode="after")
    def non_null(self):
        if any(
            getattr(self, k) is None for k in self.model_fields_set if k != "start_date"
        ):
            raise ValueError("Null is not allowed")
        return self


class AreaCreate(Payload):
    name: Name
    color: Color


class AreaPatch(Patch):
    name: Name | None = None
    color: Color | None = None


class AreaOut(AreaCreate):
    id: UUID
    version: int
    position: int


class ItemCreate(Payload):
    title: Title
    area_id: UUID


class ItemPatch(Patch):
    title: Title | None = None
    area_id: UUID | None = None


class EntryCreate(ItemCreate):
    entry_date: date
    description: Nonempty
    next_steps: str = ""


class EntryPatch(ItemPatch):
    entry_date: date | None = None
    description: Nonempty | None = None
    next_steps: str | None = None


class EntryOut(EntryCreate):
    id: UUID
    version: int
    created_at: datetime
    updated_at: datetime


class GoalCreate(ItemCreate):
    description: str = ""
    target_date: date
    start_date: date | None = None
    status: Status = "not_started"


class GoalPatch(ItemPatch):
    description: str | None = None
    target_date: date | None = None
    start_date: date | None = None
    status: Status | None = None


class GoalOut(GoalCreate):
    id: UUID
    version: int
    completed_at: datetime | None


class ReviewCreate(ItemCreate):
    interval_value: Interval
    interval_unit: Unit
    next_review_date: date
    is_active: bool = True
    questions: list[Nonempty] = Field(min_length=1)


class ReviewPatch(ItemPatch):
    interval_value: Interval | None = None
    interval_unit: Unit | None = None
    next_review_date: date | None = None
    is_active: bool | None = None
    questions: list[Nonempty] | None = Field(default=None, min_length=1)


class SubmissionCreate(Patch):
    submitted_date: date
    answers: list[Nonempty] = Field(min_length=1)


class AnswerOut(Payload):
    question_id: UUID
    question_snapshot: str
    answer: str


class SubmissionOut(Payload):
    id: UUID
    submitted_date: date
    scheduled_date: date | None
    checklist_title: str
    answers: list[AnswerOut]


class ReviewOut(ReviewCreate):
    id: UUID
    version: int
    history: list[SubmissionOut]


class PreferencePatch(Patch):
    theme_mode: Literal["light", "dark"] | None = None
    accent_color: Color | None = None
    calendar_scene: Name | None = None
    calendar_palette: Name | None = None
    timezone: Name | None = None

    @field_validator("timezone")
    @classmethod
    def check_zone(cls, value):
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, ValueError, TypeError):
            raise ValueError("Unknown timezone") from None
        return value


class PreferenceOut(Payload):
    version: int
    theme_mode: str
    accent_color: Color
    calendar_scene: str
    calendar_palette: str
    timezone: str
    recent_colors: list[Color]
