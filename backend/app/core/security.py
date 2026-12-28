import hashlib
import secrets
from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy import select

from ..database.base import now
from ..models.account import LoginSession, User

COOKIE = "career_session"
TTL = 30 * 86400


def derive(credentials, salt):
    return hashlib.scrypt(
        credentials.password.get_secret_value().encode(),
        salt=salt,
        n=2**17,
        r=8,
        p=1,
        maxmem=256 * 1024 * 1024,
    )


def digest(token):
    return hashlib.sha256(token.encode()).digest()


def authenticate(db, credentials):
    row = db.scalar(select(User).where(User.email == credentials.email))
    value = derive(credentials, row.salt if row else bytes(16))
    if (
        not row
        or not row.is_active
        or not secrets.compare_digest(value, row.password_hash)
    ):
        raise HTTPException(401, "Incorrect email or password.")
    return row


def create_user(db, credentials):
    salt = secrets.token_bytes(16)
    user = User(
        email=credentials.email, salt=salt, password_hash=derive(credentials, salt)
    )
    db.add(user)
    db.flush()
    return user


def new_login(db, user, token):
    user.last_login_at = now()
    db.add(
        LoginSession(
            user_id=user.id,
            token_hash=digest(token),
            expires_at=now() + timedelta(seconds=TTL),
            last_used_at=now(),
        )
    )
