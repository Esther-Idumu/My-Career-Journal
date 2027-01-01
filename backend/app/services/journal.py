from calendar import monthrange
from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy import delete, select

from ..database.base import now
from ..models.account import Preference, RecentColor
from ..models.journal import Area, Entry, Goal
from ..models.review import Answer, Checklist, Question, Submission
from ..schemas.resources import PreferenceOut, ReviewOut, SubmissionOut
from .goals import validate_goal

DEFAULT_AREAS = ["Work", "Personal projects", "Learning", "Creative"]
COLORS = [
    "#9874dc",
    "#309c90",
    "#e7a02e",
    "#e07699",
    "#5388dd",
    "#e56649",
    "#71904a",
    "#506078",
]


def active(cls, uid):
    return select(cls).where(cls.user_id == uid, cls.deleted_at.is_(None))


def owned(db, cls, uid, id):
    row = db.scalar(active(cls, uid).where(cls.id == id))
    if row is None:
        raise HTTPException(404, "Record not found.")
    return row


def bump(row, version):
    if row.version != version:
        raise HTTPException(409, "This item changed. Reload before saving.")
    row.version += 1


def changes(row, patch):
    bump(row, patch.version)
    for key, value in patch.model_dump(
        exclude_unset=True, exclude={"version", "questions"}
    ).items():
        setattr(row, key, value)


def set_colors(db, uid, colors):
    db.execute(delete(RecentColor).where(RecentColor.user_id == uid))
    stamp = now()
    for i, color in enumerate(dict.fromkeys(c.lower() for c in colors)):
        if i == 8:
            break
        db.add(
            RecentColor(
                user_id=uid, color=color, last_used_at=stamp - timedelta(seconds=i)
            )
        )


def preferences(db, uid):
    pref = db.get(Preference, uid)
    colors = db.scalars(
        select(RecentColor.color)
        .where(RecentColor.user_id == uid)
        .order_by(RecentColor.last_used_at.desc())
    ).all()
    return PreferenceOut.model_validate(
        {
            **vars_for(
                pref,
                "version",
                "theme_mode",
                "accent_color",
                "calendar_scene",
                "calendar_palette",
                "timezone",
            ),
            "recent_colors": colors,
        }
    )


def vars_for(row, *names):
    return {k: getattr(row, k) for k in names}


def area_name(db, uid, name, exclude=None):
    key = name.casefold()
    if key == "all areas" or db.scalar(
        active(Area, uid).where(Area.name_key == key, Area.id != exclude)
    ):
        raise HTTPException(409, "Choose a different area name.")
    return key


def transfer_area(db, uid, area, destination):
    if destination == area.id:
        raise HTTPException(422, "Choose another area.")
    if destination:
        owned(db, Area, uid, destination)
    for cls in (Entry, Goal, Checklist):
        for row in db.scalars(active(cls, uid).where(cls.area_id == area.id)):
            if not destination:
                raise HTTPException(409, "Move existing items to another area first.")
            row.area_id = destination
            row.version += 1
    area.deleted_at = now()


def questions(db, checklist):
    return db.scalars(
        select(Question)
        .where(Question.checklist_id == checklist.id, Question.deleted_at.is_(None))
        .order_by(Question.position)
    ).all()


def set_questions(db, checklist, texts):
    db.flush()
    old = questions(db, checklist)
    if [q.question_text for q in old] == texts:
        return old
    for q in old:
        q.deleted_at = now()
    rows = [
        Question(checklist_id=checklist.id, position=i, question_text=q)
        for i, q in enumerate(texts)
    ]
    db.add_all(rows)
    db.flush()
    return rows


def add_submission(db, row, day, pairs, legacy=False):
    submission = Submission(
        user_id=row.user_id,
        checklist_id=row.id,
        checklist_title=row.title,
        submitted_date=day,
        scheduled_date=None if legacy else row.next_review_date,
        submitted_at=None if legacy else now(),
    )
    db.add(submission)
    db.flush()
    for i, (q, value) in enumerate(pairs):
        db.add(
            Answer(
                checklist_id=row.id,
                submission_id=submission.id,
                question_id=q.id,
                question_snapshot=q.question_text,
                answer=value,
                position=i,
            )
        )


def next_review_date(due, submitted, interval, unit):
    """Skip missed dates and preserve the planned cadence on extra reviews."""
    if submitted < due:
        return due
    if unit != "months":
        step = timedelta(**{unit: interval})
        return due + ((submitted - due) // step + 1) * step

    def after(months):
        years, month = divmod(due.month - 1 + months, 12)
        year = due.year + years
        end = monthrange(year, month + 1)[1]
        at_end = due.day == monthrange(due.year, due.month)[1]
        return due.replace(
            year=year, month=month + 1, day=end if at_end else min(due.day, end)
        )

    elapsed = (submitted.year - due.year) * 12 + submitted.month - due.month
    offset = elapsed // interval * interval
    candidate = after(offset)
    return candidate if candidate > submitted else after(offset + interval)


def submit_review(db, row, payload):
    bump(row, payload.version)
    prompts = questions(db, row)
    if not row.is_active or len(prompts) != len(payload.answers):
        raise HTTPException(422, "Answer each active question.")
    day = payload.submitted_date
    add_submission(db, row, day, zip(prompts, payload.answers))
    try:
        row.next_review_date = next_review_date(
            row.next_review_date, day, row.interval_value, row.interval_unit
        )
    except (OverflowError, ValueError):
        raise HTTPException(422, "Review date out of range.") from None


def reviews(db, rows):
    ids = [row.id for row in rows]
    if not ids:
        return []
    prompts = {id: [] for id in ids}
    history = {id: [] for id in ids}
    for q in db.scalars(
        select(Question)
        .where(Question.checklist_id.in_(ids), Question.deleted_at.is_(None))
        .order_by(Question.position)
    ):
        prompts[q.checklist_id].append(q.question_text)
    answers = {}
    for a in db.scalars(
        select(Answer).where(Answer.checklist_id.in_(ids)).order_by(Answer.position)
    ):
        answers.setdefault(a.submission_id, []).append(a)
    for sub in db.scalars(
        select(Submission)
        .where(Submission.checklist_id.in_(ids))
        .order_by(Submission.created_at.desc())
    ):
        history[sub.checklist_id].append(
            SubmissionOut(
                **vars_for(
                    sub, "id", "submitted_date", "scheduled_date", "checklist_title"
                ),
                answers=answers.get(sub.id, []),
            )
        )
    return [
        ReviewOut(
            **vars_for(
                r,
                "id",
                "version",
                "area_id",
                "title",
                "interval_value",
                "interval_unit",
                "next_review_date",
                "is_active",
            ),
            questions=prompts[r.id],
            history=history[r.id],
        )
        for r in rows
    ]


def validate_item(db, row):
    owned(db, Area, row.user_id, row.area_id)
    if isinstance(row, Goal):
        validate_goal(db, row)
        if row.status == "completed":
            row.completed_at = row.completed_at or now()
        else:
            row.completed_at = None
