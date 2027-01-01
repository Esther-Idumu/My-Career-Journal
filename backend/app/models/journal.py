from datetime import date, datetime
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    String,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from ..database.base import Base, Owned, color_check


class Area(Owned, Base):
    __tablename__ = "areas"
    name: Mapped[str] = mapped_column(String(50))
    name_key: Mapped[str]
    color: Mapped[str]
    position: Mapped[int]
    __table_args__ = (
        UniqueConstraint("user_id", "id"),
        color_check("color"),
        Index(
            "active_area_name",
            "user_id",
            "name_key",
            unique=True,
            postgresql_where=text("deleted_at IS NULL"),
        ),
    )


def area_fk():
    return ForeignKeyConstraint(["user_id", "area_id"], ["areas.user_id", "areas.id"])


class Item(Owned):
    area_id: Mapped[UUID]
    title: Mapped[str] = mapped_column(String(255))


class Entry(Item, Base):
    __tablename__ = "daily_entries"
    entry_date: Mapped[date]
    description: Mapped[str]
    next_steps: Mapped[str] = mapped_column(default="")
    __table_args__ = (
        area_fk(),
        Index("entry_date_idx", "user_id", "entry_date"),
        Index("area_date_idx", "user_id", "area_id", "entry_date"),
    )


class Goal(Item, Base):
    __tablename__ = "goals"
    period_type: Mapped[str] = mapped_column(String(12), server_default="custom")
    priority: Mapped[str] = mapped_column(String(8), server_default="medium")
    parent_goal_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("goals.id", name="goal_parent_fk")
    )
    description: Mapped[str] = mapped_column(default="")
    start_date: Mapped[date | None]
    target_date: Mapped[date]
    status: Mapped[str] = mapped_column(default="not_started")
    completed_at: Mapped[datetime | None]
    __table_args__ = (
        area_fk(),
        CheckConstraint(
            "status IN ('not_started','in_progress','completed','paused','cancelled')"
        ),
        Index("goal_parent", "user_id", "parent_goal_id"),
        Index("goal_target", "user_id", "target_date"),
        Index("goal_status", "user_id", "status"),
    )
