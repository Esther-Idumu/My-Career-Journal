"""Fixed windows anchored to the first request, shared across API workers."""

import os
import secrets
from ipaddress import ip_address, ip_network
from time import time

from fastapi import HTTPException
from sqlalchemy import case, delete, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from ..core.security import COOKIE, digest
from ..database.base import now
from ..models.account import LoginSession, RateLimit

# (requests, seconds)
POLICIES = {
    "anonymous": (240, 60),
    "api": (120, 60),
    "register": (5, 3600),
    "login_ip": (30, 900),
    "login_email": (5, 900),
    "pdf": (10, 600),
    "logout": (60, 60),
}


def client_network(request):
    peer = request.client.host if request.client else "unknown"
    if os.getenv("VERCEL") == "1":
        peer = (
            request.headers.get("x-vercel-forwarded-for")
            or request.headers.get("x-forwarded-for")
            or peer
        )
    try:
        address = ip_address(peer.strip())
    except ValueError:
        return "unknown"
    if address.version == 6:
        if address.ipv4_mapped:
            return str(address.ipv4_mapped)
        return str(ip_network((address, 64), strict=False))
    return str(address)


def charge(db, policy, identity):
    maximum, seconds = POLICIES[policy]
    stamp = int(time())
    key = digest(f"{policy}:{identity}")
    insert = pg_insert if db.get_bind().dialect.name == "postgresql" else sqlite_insert
    table = RateLimit.__table__
    expired = table.c.expires <= stamp
    stmt = insert(table).values(key=key, hits=1, expires=stamp + seconds)
    stmt = stmt.on_conflict_do_update(
        index_elements=[table.c.key],
        set_={
            "hits": case((expired, 1), else_=table.c.hits + 1),
            "expires": case((expired, stamp + seconds), else_=table.c.expires),
        },
        where=expired | (table.c.hits < maximum),
    ).returning(table.c.hits)
    if db.scalar(stmt) is None:
        end = db.scalar(select(RateLimit.expires).where(RateLimit.key == key))
        raise HTTPException(
            429,
            "Too many requests. Please try again later.",
            headers={"Retry-After": str(max(1, (end or stamp) - stamp))},
        )
    return key


def check_request(db, request):
    path = request.scope["route"].path.removeprefix("/api/").lstrip("/")
    network = client_network(request)
    if path == "login":
        charge(db, "login_ip", network)
    elif path == "logout":
        charge(db, "logout", network)
    elif path == "register":
        charge(db, "register", network)
    else:
        token = request.cookies.get(COOKIE)
        owner = token and db.scalar(
            select(LoginSession.user_id).where(
                LoginSession.token_hash == digest(token),
                LoginSession.revoked_at.is_(None),
                LoginSession.expires_at > now(),
            )
        )
        if owner:
            charge(db, "api", owner)
            if path == "reports/pdf":
                charge(db, "pdf", owner)
        else:
            charge(db, "anonymous", network)
    # Amortize cleanup and bound work per request.
    if secrets.randbelow(100) == 0:
        expired = (
            select(RateLimit.key).where(RateLimit.expires <= int(time())).limit(500)
        )
        db.execute(
            delete(RateLimit)
            .where(RateLimit.key.in_(expired))
            .execution_options(synchronize_session=False)
        )


def reset_login(db, key):
    db.execute(delete(RateLimit).where(RateLimit.key == key))
