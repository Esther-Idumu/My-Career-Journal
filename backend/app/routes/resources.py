from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import func, select

from ..database.base import now
from ..models.account import Preference
from ..models.journal import Area, Entry, Goal
from ..models.review import Checklist
from ..reports import render_report
from ..schemas import resources as dto
from ..schemas.auth import UserOut
from ..services import journal as service
from ..services.goals import children
from ..services.journal import active, bump, changes, owned
from .dependencies import DB, Owner

router = APIRouter()


@router.get("/me", response_model=UserOut)
def me(user: Owner):
    return user


@router.get("/areas", response_model=list[dto.AreaOut])
def areas(user: Owner, db: DB):
    return db.scalars(active(Area, user.id).order_by(Area.position)).all()


@router.post("/areas", response_model=dto.AreaOut)
def add_area(payload: dto.AreaCreate, user: Owner, db: DB):
    key = service.area_name(db, user.id, payload.name)
    pos = db.scalar(select(func.max(Area.position)).where(Area.user_id == user.id))
    row = Area(
        user_id=user.id,
        name_key=key,
        position=0 if pos is None else pos + 1,
        **payload.model_dump(),
    )
    db.add(row)
    db.flush()
    return row


@router.patch("/areas/{id}", response_model=dto.AreaOut)
def edit_area(id: UUID, payload: dto.AreaPatch, user: Owner, db: DB):
    row = owned(db, Area, user.id, id)
    if payload.name:
        row.name_key = service.area_name(db, user.id, payload.name, id)
    changes(row, payload)
    db.flush()
    return row


@router.delete("/areas/{id}", status_code=204)
def delete_area(
    id: UUID,
    version: Annotated[int, Query(ge=1)],
    user: Owner,
    db: DB,
    move_to: UUID | None = None,
):
    row = owned(db, Area, user.id, id)
    bump(row, version)
    service.transfer_area(db, user.id, row, move_to)


@router.get("/preferences")
def preferences(user: Owner, db: DB) -> dto.PreferenceOut:
    return service.preferences(db, user.id)


@router.patch("/preferences")
def edit_preferences(
    payload: dto.PreferencePatch, user: Owner, db: DB
) -> dto.PreferenceOut:
    row = db.get(Preference, user.id)
    if payload.accent_color:
        service.set_colors(
            db,
            user.id,
            [
                payload.accent_color,
                row.accent_color,
                *service.preferences(db, user.id).recent_colors,
            ],
        )
    changes(row, payload)
    db.flush()
    return service.preferences(db, user.id)


@router.get("/entries", response_model=list[dto.EntryOut])
def entries(
    user: Owner,
    db: DB,
    area_id: UUID | None = None,
    day: Annotated[dto.Day | None, Query(alias="date")] = None,
    page: Annotated[int, Query(ge=1, le=1000000)] = 1,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
):
    stmt = active(Entry, user.id)
    if day:
        stmt = stmt.where(Entry.entry_date == day)
    if area_id:
        stmt = stmt.where(Entry.area_id == area_id)
    return db.scalars(
        stmt.order_by(Entry.entry_date.desc(), Entry.created_at.desc(), Entry.id)
        .offset((page - 1) * limit)
        .limit(limit)
    ).all()


@router.get("/goals", response_model=list[dto.GoalOut])
def goals(user: Owner, db: DB, area_id: UUID | None = None):
    stmt = active(Goal, user.id)
    if area_id:
        stmt = stmt.where(Goal.area_id == area_id)
    return db.scalars(stmt.order_by(Goal.created_at)).all()


@router.get("/reviews")
def reviews(user: Owner, db: DB, area_id: UUID | None = None) -> list[dto.ReviewOut]:
    stmt = active(Checklist, user.id)
    if area_id:
        stmt = stmt.where(Checklist.area_id == area_id)
    return service.reviews(db, db.scalars(stmt.order_by(Checklist.created_at)).all())


@router.post("/reviews/{id}/submissions")
def submit(
    id: UUID, payload: dto.SubmissionCreate, user: Owner, db: DB
) -> dto.ReviewOut:
    row = owned(db, Checklist, user.id, id)
    service.submit_review(db, row, payload)
    db.flush()
    return service.reviews(db, [row])[0]


@router.get("/reports/pdf")
def report(
    start: dto.Day, end: dto.Day, user: Owner, db: DB, area_id: UUID | None = None
):
    if end < start:
        raise HTTPException(422, "End date must be on or after start date.")
    area = owned(db, Area, user.id, area_id).name if area_id else ""
    stmt = (
        active(Entry, user.id)
        .add_columns(Area.name)
        .join(Area, Entry.area_id == Area.id)
        .where(Entry.entry_date.between(start, end))
        .order_by(Entry.entry_date, Entry.created_at)
    )
    if area_id:
        stmt = stmt.where(Entry.area_id == area_id)
    # Bound report generation before loading entry bodies into Python.
    sizes = stmt.with_only_columns(
        func.length(Entry.title)
        + func.length(Entry.description)
        + func.length(Entry.next_steps),
        maintain_column_froms=True,
    ).limit(501)
    lengths = db.scalars(sizes).all()
    if len(lengths) > 500 or sum(lengths) > 500000:
        raise HTTPException(413, "Report too large. Choose a smaller range or area.")
    items = [
        {
            "area": name,
            "day": e.entry_date.isoformat(),
            "title": e.title,
            "notes": e.description,
            "next": e.next_steps,
        }
        for e, name in db.execute(stmt)
    ]
    if not items:
        raise HTTPException(404, "No entries in this range")
    return render_report(items, start, end, area)


@router.get("/entries/{id}", response_model=dto.EntryOut)
def get_entries(id: UUID, user: Owner, db: DB):
    row = owned(db, Entry, user.id, id)
    return row


@router.post("/entries", response_model=dto.EntryOut)
def create_entries(payload: dto.EntryCreate, user: Owner, db: DB):
    row = Entry(user_id=user.id, **payload.model_dump(exclude={"questions"}))
    service.validate_item(db, row)
    db.add(row)
    db.flush()

    return row


@router.patch("/entries/{id}", response_model=dto.EntryOut)
def patch_entries(id: UUID, payload: dto.EntryPatch, user: Owner, db: DB):
    row = owned(db, Entry, user.id, id)
    changes(row, payload)
    with db.no_autoflush:
        service.validate_item(db, row)
    db.flush()

    return row


@router.delete("/entries/{id}", status_code=204)
def delete_entries(id: UUID, version: Annotated[int, Query(ge=1)], user: Owner, db: DB):
    row = owned(db, Entry, user.id, id)
    bump(row, version)
    row.deleted_at = now()


@router.get("/goals/{id}", response_model=dto.GoalOut)
def get_goals(id: UUID, user: Owner, db: DB):
    row = owned(db, Goal, user.id, id)
    return row


@router.post("/goals", response_model=dto.GoalOut)
def create_goals(payload: dto.GoalCreate, user: Owner, db: DB):
    row = Goal(user_id=user.id, **payload.model_dump(exclude={"questions"}))
    service.validate_item(db, row)
    db.add(row)
    db.flush()

    return row


@router.patch("/goals/{id}", response_model=dto.GoalOut)
def patch_goals(id: UUID, payload: dto.GoalPatch, user: Owner, db: DB):
    row = owned(db, Goal, user.id, id)
    changes(row, payload)
    with db.no_autoflush:
        service.validate_item(db, row)
    db.flush()

    return row


@router.delete("/goals/{id}", status_code=204)
def delete_goals(id: UUID, version: Annotated[int, Query(ge=1)], user: Owner, db: DB):
    row = owned(db, Goal, user.id, id)
    bump(row, version)
    for child in children(db, row):
        child.parent_goal_id = None
        child.version += 1
    row.deleted_at = now()


@router.get("/reviews/{id}", response_model=dto.ReviewOut)
def get_reviews(id: UUID, user: Owner, db: DB):
    row = owned(db, Checklist, user.id, id)
    return service.reviews(db, [row])[0]


@router.post("/reviews", response_model=dto.ReviewOut)
def create_reviews(payload: dto.ReviewCreate, user: Owner, db: DB):
    row = Checklist(user_id=user.id, **payload.model_dump(exclude={"questions"}))
    service.validate_item(db, row)
    db.add(row)
    db.flush()
    service.set_questions(db, row, payload.questions)
    return service.reviews(db, [row])[0]


@router.patch("/reviews/{id}", response_model=dto.ReviewOut)
def patch_reviews(id: UUID, payload: dto.ReviewPatch, user: Owner, db: DB):
    row = owned(db, Checklist, user.id, id)
    changes(row, payload)
    with db.no_autoflush:
        service.validate_item(db, row)
    db.flush()
    if payload.questions:
        service.set_questions(db, row, payload.questions)
    return service.reviews(db, [row])[0]


@router.delete("/reviews/{id}", status_code=204)
def delete_reviews(id: UUID, version: Annotated[int, Query(ge=1)], user: Owner, db: DB):
    row = owned(db, Checklist, user.id, id)
    bump(row, version)
    row.deleted_at = now()
