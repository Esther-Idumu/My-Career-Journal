import os
from pathlib import Path

from sqlalchemy.engine import URL, make_url

root = Path(__file__).resolve().parents[3]


def database_url():
    value = os.getenv("DATABASE_URL")
    if value:
        url = make_url(value)
        if url.get_backend_name() not in ("postgres", "postgresql"):
            raise ValueError("DATABASE_URL must point to PostgreSQL")
        return url.set(drivername="postgresql+psycopg")
    if os.getenv("VERCEL"):
        raise RuntimeError("Configure DATABASE_URL for the Vercel backend.")
    return URL.create("sqlite", database=str(root / "journal.sqlite"))
