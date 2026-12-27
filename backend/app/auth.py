import hashlib
import secrets
import os
import time
from contextlib import closing

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field, SecretStr, field_validator

from .storage import connect, execute

router = APIRouter(prefix="/api")
TTL = 30 * 86400
COOKIE = "career_session"


class Credentials(BaseModel):
    email: str = Field(max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: SecretStr = Field(min_length=8, max_length=256)

    @field_validator("email")
    @classmethod
    def normalize(cls, value):
        return value.casefold()


def derive(credentials, salt):
    return hashlib.scrypt(credentials.password.get_secret_value().encode(),
                          salt=salt, n=2**17, r=8, p=1, maxmem=256*1024*1024)


def create_account(con, credentials, data=None):
    salt = secrets.token_bytes(16)
    row = execute(
        con,
        """INSERT INTO accounts(email,salt,password_hash,data) VALUES (?,?,?,?)
           ON CONFLICT(email) DO NOTHING RETURNING id""",
        (credentials.email, salt, derive(credentials, salt), data),
    ).fetchone()
    if not row:
        raise HTTPException(409, "Email unavailable. Try signing in.")
    return row["id"]


def digest(token):
    return hashlib.sha256(token.encode()).digest()


def current(request: Request):
    with closing(connect()) as con:
        user = execute(con,
            """SELECT id,email FROM accounts JOIN sessions ON accounts.id=sessions.owner
               WHERE digest=? AND expires>?""",
            (digest(request.cookies.get(COOKIE, "")), time.time())
        ).fetchone()
    if not user:
        raise HTTPException(401, "Sign in again.")
    return dict(user)


def start_session(con, owner, request, response):
    token = secrets.token_urlsafe(32)
    now = int(time.time())
    execute(con, "DELETE FROM sessions WHERE expires<=? OR digest=?",
                (now, digest(request.cookies.get(COOKIE, ""))))
    execute(con, "INSERT INTO sessions VALUES (?,?,?)", (digest(token), owner, now+TTL))
    response.set_cookie(COOKIE, token, httponly=True, samesite="strict",
                        secure=bool(os.getenv("VERCEL")) or request.url.scheme == "https", max_age=TTL)
    return {"ok": True}


@router.post("/register")
def register(credentials: Credentials, request: Request, response: Response):
    with closing(connect()) as con, con:
        owner = create_account(con, credentials)
        return start_session(con, owner, request, response)


@router.post("/login")
def login(credentials: Credentials, request: Request, response: Response):
    with closing(connect()) as con, con:
        row = execute(con, "SELECT id,salt,password_hash FROM accounts WHERE email=?",
                          (credentials.email,)).fetchone()
        value = derive(credentials, row["salt"] if row else bytes(16))
        if not row or not secrets.compare_digest(value, row["password_hash"]):
            raise HTTPException(401, "Incorrect email or password.")
        return start_session(con, row["id"], request, response)


@router.post("/logout")
def logout(request: Request, response: Response):
    with closing(connect()) as con, con:
        execute(con, "DELETE FROM sessions WHERE digest=?",
                    (digest(request.cookies.get(COOKIE, "")),))
    response.delete_cookie(COOKIE)
    return {"ok": True}
