from calendar import monthrange
from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy import select

from ..models.journal import Goal


def period_bounds(day, period):
    if period == "daily":
        return day, day
    if period == "weekly":
        start = day - timedelta(days=day.weekday())
        return start, start + timedelta(days=6)
    months = {"monthly": 1, "quarterly": 3, "yearly": 12}[period]
    first = (day.month - 1) // months * months + 1
    last = first + months - 1
    return day.replace(month=first, day=1), day.replace(
        month=last, day=monthrange(day.year, last)[1]
    )


def children(db, row):
    return db.scalars(
        select(Goal).where(
            Goal.user_id == row.user_id,
            Goal.deleted_at.is_(None),
            Goal.parent_goal_id == row.id,
        )
    ).all()


def validate_goal(db, row):
    if row.period_type != "custom":
        try:
            row.start_date, row.target_date = period_bounds(
                row.target_date, row.period_type
            )
        except OverflowError:
            raise HTTPException(422, "Week exceeds supported dates.") from None
    if row.start_date and row.start_date > row.target_date:
        raise HTTPException(422, "Target date precedes start date.")
    if row.id and any(child.area_id != row.area_id for child in children(db, row)):
        raise HTTPException(422, "Move subgoals first.")
    seen = {row.id}
    parent = row.parent_goal_id
    while parent is not None:
        if parent in seen:
            raise HTTPException(422, "Circular goal hierarchy.")
        seen.add(parent)
        node = db.scalar(
            select(Goal).where(
                Goal.id == parent,
                Goal.user_id == row.user_id,
                Goal.area_id == row.area_id,
                Goal.deleted_at.is_(None),
            )
        )
        if node is None:
            raise HTTPException(422, "Choose a parent in the same area.")
        parent = node.parent_goal_id
