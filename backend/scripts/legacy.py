"""Frozen v1 import format. Used by revision 0002 and the local pre-login importer."""

from datetime import UTC, date, datetime

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import inspect, select, text
from sqlalchemy.orm import Session

from ..app.database.base import now
from ..app.models.account import LoginSession, Preference, User
from ..app.models.journal import Area, Entry, Goal
from ..app.models.review import Checklist, Question
from ..app.services.journal import (
    COLORS,
    DEFAULT_AREAS,
    add_submission,
    preferences,
    reviews,
    set_colors,
    set_questions,
)


class Legacy(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)


class Item(Legacy):
    title: str = Field(max_length=255)
    day: date
    area: str


class OldEntry(Item):
    notes: str
    next: str = ""


class OldGoal(Item):
    notes: str = ""
    done: bool = False


class OldAnswer(Legacy):
    q: str
    answer: str


class OldSubmission(Legacy):
    day: date
    answers: list[OldAnswer]


class OldReview(Item):
    interval: int
    unit: str
    questions: list[str]
    history: list[OldSubmission] = []


class Document(Legacy):
    version: int = 0
    areas: list[str] = DEFAULT_AREAS
    areaColors: dict[str, str] = {}
    entries: list[OldEntry] = []
    goals: list[OldGoal] = []
    reviews: list[OldReview] = []
    dark: bool = False
    color: str = "#173967"
    scene: str = "Desk"
    palette: str = "Peach"
    recentColors: list[str] = []


def verify(ok):
    if not ok:
        raise ValueError("Legacy migration verification failed")


def import_document(db, user, raw):
    doc = Document.model_validate_json(raw) if raw is not None else Document()
    uid = user.id
    if "recentColors" not in doc.model_fields_set:
        if doc.color == "#ef683e":
            doc.color = "#173967"
        if doc.scene == "Sunset" and doc.palette == "Peach":
            doc.scene = "Desk"
    db.add(
        Preference(
            user_id=uid,
            accent_color=doc.color,
            theme_mode="dark" if doc.dark else "light",
            calendar_scene=doc.scene,
            calendar_palette=doc.palette,
        )
    )
    set_colors(db, uid, doc.recentColors)
    areas = {}
    for index, name in enumerate(doc.areas):
        area = Area(
            user_id=uid,
            name=name,
            name_key=name.casefold(),
            position=index,
            color=doc.areaColors.get(name, COLORS[index % len(COLORS)]),
        )
        db.add(area)
        areas[name] = area
    db.flush()

    def fields(item):
        if item.area not in areas:
            raise ValueError("Unknown area on legacy item")
        return {"user_id": uid, "area_id": areas[item.area].id, "title": item.title}

    for e in doc.entries:
        db.add(
            Entry(**fields(e), entry_date=e.day, description=e.notes, next_steps=e.next)
        )
    for g in doc.goals:
        # Revision 0002 runs before goal planning columns exist.
        db.execute(
            Goal.__table__.insert()
            .inline()
            .values(
                **fields(g),
                target_date=g.day,
                description=g.notes,
                status="completed" if g.done else "not_started",
            )
        )
    for r in doc.reviews:
        row = Checklist(
            **fields(r),
            next_review_date=r.day,
            interval_value=r.interval,
            interval_unit=r.unit,
        )
        db.add(row)
        current = set_questions(db, row, r.questions)
        for sub in reversed(r.history):
            pairs = []
            for i, a in enumerate(sub.answers):
                if i < len(current) and current[i].question_text == a.q:
                    q = current[i]
                else:
                    q = Question(
                        checklist_id=row.id,
                        position=i,
                        question_text=a.q,
                        deleted_at=now(),
                    )
                    db.add(q)
                pairs.append((q, a.answer))
            add_submission(db, row, sub.day, pairs, legacy=True)
    db.flush()
    db.expire_all()

    def rows(cls):
        return db.scalars(
            select(cls).where(cls.user_id == uid).order_by(cls.created_at)
        ).all()

    pref = preferences(db, uid)
    verify(
        (
            pref.accent_color,
            pref.theme_mode == "dark",
            pref.calendar_scene,
            pref.calendar_palette,
        )
        == (doc.color, doc.dark, doc.scene, doc.palette)
    )
    verify(
        pref.recent_colors
        == list(dict.fromkeys(c.lower() for c in doc.recentColors))[:8]
    )
    verify(
        [(a.name, a.color) for a in sorted(rows(Area), key=lambda a: a.position)]
        == [
            (n, doc.areaColors.get(n, COLORS[i % len(COLORS)]))
            for i, n in enumerate(doc.areas)
        ]
    )
    verify(
        sorted(
            (e.title, e.entry_date, e.area_id, e.description, e.next_steps)
            for e in rows(Entry)
        )
        == sorted(
            (e.title, e.day, areas[e.area].id, e.notes, e.next) for e in doc.entries
        )
    )
    verify(
        sorted(
            (g.title, g.target_date, g.area_id, g.description, g.status == "completed")
            for g in db.execute(
                select(
                    Goal.title,
                    Goal.target_date,
                    Goal.area_id,
                    Goal.description,
                    Goal.status,
                ).where(Goal.user_id == uid)
            )
        )
        == sorted(
            (g.title, g.day, areas[g.area].id, g.notes, g.done) for g in doc.goals
        )
    )
    for old, new in zip(doc.reviews, reviews(db, rows(Checklist)), strict=True):
        verify(
            (
                old.title,
                old.day,
                old.questions,
                old.interval,
                old.unit,
                areas[old.area].id,
            )
            == (
                new.title,
                new.next_review_date,
                new.questions,
                new.interval_value,
                new.interval_unit,
                new.area_id,
            )
        )
        for before, after in zip(old.history, new.history, strict=True):
            verify(
                before.day == after.submitted_date
                and [(a.q, a.answer) for a in before.answers]
                == [(a.question_snapshot, a.answer) for a in after.answers]
            )


def convert(connection):
    tables = inspect(connection).get_table_names()
    if "accounts" not in tables:
        return
    with Session(bind=connection, join_transaction_mode="rollback_only") as db:
        owners = {}
        for row in db.execute(
            text("SELECT id,email,password_hash,salt,data FROM accounts")
        ).mappings():
            user = User(
                email=row.email,
                legacy_id=row.id,
                password_hash=row.password_hash,
                salt=row.salt,
            )
            db.add(user)
            db.flush()
            owners[row.id] = user.id
            import_document(db, user, row.data)
            verify(
                user.email == row.email
                and user.salt == row.salt
                and user.password_hash == row.password_hash
            )
        if "sessions" in tables:
            for row in db.execute(
                text("SELECT digest,owner,expires FROM sessions")
            ).mappings():
                db.add(
                    LoginSession(
                        user_id=owners[row.owner],
                        token_hash=row.digest,
                        expires_at=datetime.fromtimestamp(row.expires, UTC),
                    )
                )
        db.flush()
        db.commit()
