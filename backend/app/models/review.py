from datetime import date, datetime
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from ..database.base import Base, Editable, Record
from .journal import Item, area_fk


class Checklist(Item, Base):
    __tablename__ = "review_checklists"
    interval_value: Mapped[int]
    interval_unit: Mapped[str]
    next_review_date: Mapped[date]
    is_active: Mapped[bool] = mapped_column(default=True)
    __table_args__ = (
        area_fk(),
        UniqueConstraint("user_id", "id"),
        CheckConstraint("interval_value>0"),
        CheckConstraint("interval_unit IN ('days','weeks','months')"),
        Index("review_due", "user_id", "next_review_date"),
    )


class Question(Record, Editable, Base):
    __tablename__ = "review_questions"
    checklist_id: Mapped[UUID] = mapped_column(ForeignKey("review_checklists.id"))
    question_text: Mapped[str]
    question_type: Mapped[str] = mapped_column(default="text")
    position: Mapped[int]
    is_required: Mapped[bool] = mapped_column(default=True)
    deleted_at: Mapped[datetime | None]
    __table_args__ = (UniqueConstraint("checklist_id", "id"),)


class Submission(Record, Base):
    __tablename__ = "review_submissions"
    user_id: Mapped[UUID]
    checklist_id: Mapped[UUID]
    checklist_title: Mapped[str]
    scheduled_date: Mapped[date | None]
    submitted_at: Mapped[datetime | None]
    submitted_date: Mapped[date]
    __table_args__ = (
        ForeignKeyConstraint(
            ["user_id", "checklist_id"],
            ["review_checklists.user_id", "review_checklists.id"],
        ),
        UniqueConstraint("checklist_id", "id"),
    )


class Answer(Record, Base):
    __tablename__ = "review_answers"
    checklist_id: Mapped[UUID]
    submission_id: Mapped[UUID]
    question_id: Mapped[UUID]
    question_snapshot: Mapped[str]
    answer: Mapped[str]
    position: Mapped[int]
    __table_args__ = (
        ForeignKeyConstraint(
            ["checklist_id", "submission_id"],
            ["review_submissions.checklist_id", "review_submissions.id"],
        ),
        ForeignKeyConstraint(
            ["checklist_id", "question_id"],
            ["review_questions.checklist_id", "review_questions.id"],
        ),
        UniqueConstraint("submission_id", "question_id"),
    )
