from typing import Annotated

from fastapi import Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.security import COOKIE, digest
from ..database.base import now
from ..database.session import engine
from ..models.account import LoginSession, User
from ..services.limits import check_request


def transaction(request: Request):
    write = request.method in {"POST", "PUT", "PATCH", "DELETE"}
    # Commit quota use before the handler, even when its own transaction fails.
    # Reuse the connection so SQLite never needs two concurrent writers.
    with engine().connect() as connection:
        connection.execution_options(write=True)
        with Session(connection) as counters, counters.begin():
            check_request(counters, request)
        connection.execution_options(write=write)
        with Session(connection, expire_on_commit=False) as db, db.begin():
            yield db


DB = Annotated[Session, Depends(transaction, scope="function")]


def current(request: Request, db: DB):
    stmt = (
        select(User, LoginSession)
        .join(LoginSession)
        .where(
            User.is_active.is_(True),
            LoginSession.token_hash == digest(request.cookies.get(COOKIE, "")),
            LoginSession.revoked_at.is_(None),
            LoginSession.expires_at > now(),
        )
    )
    write = request.method not in {"GET", "HEAD"}
    if write:
        stmt = stmt.with_for_update()
    result = db.execute(stmt).first()
    if not result:
        raise HTTPException(401, "Sign in again.")
    user, session = result
    if (write or "x-account" in request.headers) and request.headers.get(
        "x-account"
    ) != str(user.id):
        raise HTTPException(409, "Account changed. Reload before editing.")
    if write:
        session.last_used_at = now()
    return user


Owner = Annotated[User, Depends(current, scope="function")]
