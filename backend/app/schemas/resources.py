import re
from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import (
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StrictBool,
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


def validate_day(value):
    if type(value) is date:
        return value
    if not isinstance(value, str) or not re.fullmatch(
        r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value
    ):
        raise ValueError("Use YYYY-MM-DD")
    return date.fromisoformat(value)


Day = Annotated[date, BeforeValidator(validate_day)]
Notes = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20000)
]
Details = Annotated[str, StringConstraints(strip_whitespace=True, max_length=10000)]
Question = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)
]
Answer = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=10000)
]
Questions = Annotated[list[Question], Field(min_length=1, max_length=50)]
Scene = Literal[
    "Desk",
    "Sunset",
    "Forest",
    "Sailboats",
    "Skyline",
    "Wildflowers",
    "Orbit",
    "Dunes",
    "Peaks",
    "Abstract",
    "Plain",
]
Palette = Literal[
    "Peach", "Rose", "Lilac", "Ocean", "Mint", "Moss", "Honey", "Slate", "Midnight"
]
Status = Literal["not_started", "in_progress", "completed", "paused", "cancelled"]
Unit = Literal["days", "weeks", "months"]
Interval = Annotated[int, Field(strict=True, ge=1, le=365)]


class Payload(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True)


class Input(Payload):
    @field_validator("*", mode="before")
    @classmethod
    def safe_text(cls, value, info):
        for part in value if isinstance(value, list) else [value]:
            if isinstance(part, str):
                if re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ud800-\udfff]", part):
                    raise ValueError("Unsupported control character")
                if info.field_name in {"name", "title", "questions"} and re.search(
                    r"[\r\n\t]", part
                ):
                    raise ValueError("Use one line")
        return value


class Patch(Input):
    version: int = Field(strict=True, ge=1)

    @model_validator(mode="after")
    def non_null(self):
        if self.model_fields_set == {"version"}:
            raise ValueError("No changes supplied")
        if any(
            getattr(self, k) is None
            for k in self.model_fields_set
            if k not in {"start_date", "parent_goal_id"}
        ):
            raise ValueError("Null is not allowed")
        return self


class AreaCreate(Input):
    name: Name
    color: Color


class AreaPatch(Patch):
    name: Name | None = None
    color: Color | None = None


class AreaOut(Payload):
    name: str
    color: Color
    id: UUID
    version: int
    position: int


class ItemCreate(Input):
    title: Title
    area_id: UUID


class ItemPatch(Patch):
    title: Title | None = None
    area_id: UUID | None = None


class EntryCreate(ItemCreate):
    entry_date: Day
    description: Notes
    next_steps: Details = ""


class EntryPatch(ItemPatch):
    entry_date: Day | None = None
    description: Notes | None = None
    next_steps: Details | None = None


class EntryOut(Payload):
    title: str
    area_id: UUID
    entry_date: date
    description: str
    next_steps: str
    id: UUID
    version: int
    created_at: datetime
    updated_at: datetime


Period = Literal["daily", "weekly", "monthly", "quarterly", "yearly", "custom"]
Priority = Literal["low", "medium", "high"]


class GoalCreate(ItemCreate):
    period_type: Period = "custom"
    priority: Priority = "medium"
    parent_goal_id: UUID | None = None
    description: Details = ""
    target_date: Day
    start_date: Day | None = None
    status: Status = "not_started"


class GoalPatch(ItemPatch):
    period_type: Period | None = None
    priority: Priority | None = None
    parent_goal_id: UUID | None = None
    description: Details | None = None
    target_date: Day | None = None
    start_date: Day | None = None
    status: Status | None = None


class GoalOut(Payload):
    period_type: Period
    priority: Priority
    parent_goal_id: UUID | None
    title: str
    area_id: UUID
    description: str
    target_date: date
    start_date: date | None
    status: Status
    id: UUID
    version: int
    completed_at: datetime | None


class ReviewCreate(ItemCreate):
    interval_value: Interval
    interval_unit: Unit
    next_review_date: Day
    is_active: StrictBool = True
    questions: Questions


class ReviewPatch(ItemPatch):
    interval_value: Interval | None = None
    interval_unit: Unit | None = None
    next_review_date: Day | None = None
    is_active: StrictBool | None = None
    questions: Questions | None = None


class SubmissionCreate(Patch):
    submitted_date: Day
    answers: list[Answer] = Field(min_length=1, max_length=50)


class AnswerOut(Payload):
    question_id: UUID
    question_snapshot: str
    answer: str


class SubmissionOut(Payload):
    id: UUID
    submitted_date: Day
    scheduled_date: Day | None
    checklist_title: str
    answers: list[AnswerOut]


class ReviewOut(Payload):
    title: str
    area_id: UUID
    next_review_date: date
    interval_value: int
    interval_unit: Unit
    is_active: bool
    questions: list[str]
    id: UUID
    version: int
    history: list[SubmissionOut]


class PreferencePatch(Patch):
    theme_mode: Literal["light", "dark"] | None = None
    accent_color: Color | None = None
    calendar_scene: Scene | None = None
    calendar_palette: Palette | None = None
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
