from datetime import date

from typing import Annotated

from pydantic import BaseModel, Field

Color = Annotated[str, Field(pattern=r'^#[a-fA-F0-9]{6}$')]


class Entry(BaseModel):
    day: date
    area: str
    title: str
    notes: str
    next: str = ""


class Journal(BaseModel):
    version: int
    areas: list[str]
    entries: list[Entry]
    goals: list[dict]
    reviews: list[dict]
    color: Color
    dark: bool
    scene: str = "Desk"
    palette: str = "Peach"
    recentColors: list[Color] = Field(default_factory=list, max_length=8)
    areaColors: dict[str, Color] = Field(default_factory=dict)
