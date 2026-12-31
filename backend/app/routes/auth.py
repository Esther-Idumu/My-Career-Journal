import os
import secrets

from fastapi import APIRouter, Request, Response
from sqlalchemy import update

from ..core.security import COOKIE, TTL, authenticate, create_user, digest, new_login
from ..database.base import now
from ..models.account import LoginSession, Preference
from ..models.journal import Area
from ..schemas.auth import Credentials, Registration
from ..services.journal import COLORS, DEFAULT_AREAS
from .dependencies import DB

router = APIRouter()


def revoke(db, request):
    db.execute(
        update(LoginSession)
        .where(
            LoginSession.token_hash == digest(request.cookies.get(COOKIE, "")),
            LoginSession.revoked_at.is_(None),
        )
        .values(revoked_at=now())
    )


def start(db, user, request, response):
    revoke(db, request)
    token = secrets.token_urlsafe(32)
    new_login(db, user, token)
    response.set_cookie(
        COOKIE,
        token,
        httponly=True,
        samesite="strict",
        secure=bool(os.getenv("VERCEL")) or request.url.scheme == "https",
        max_age=TTL,
    )
    return {"ok": True}


@router.post("/register")
def register(credentials: Registration, request: Request, response: Response, db: DB):
    user = create_user(db, credentials)
    db.add(Preference(user_id=user.id))
    for i, name in enumerate(DEFAULT_AREAS):
        db.add(
            Area(
                user_id=user.id,
                name=name,
                name_key=name.casefold(),
                position=i,
                color=COLORS[i],
            )
        )
    return start(db, user, request, response)


@router.post("/login")
def login(credentials: Credentials, request: Request, response: Response, db: DB):
    return start(db, authenticate(db, credentials), request, response)


@router.post("/logout")
def logout(request: Request, response: Response, db: DB):
    revoke(db, request)
    response.delete_cookie(COOKIE)
    return {"ok": True}
