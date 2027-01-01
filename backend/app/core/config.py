import os
from pathlib import Path

from dotenv import dotenv_values
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError

root = Path(__file__).resolve().parents[3]


def database_url(*, production=False):
    """Only Vercel and explicitly targeted migrations use DATABASE_URL."""
    if production or os.getenv("VERCEL"):
        key = "DATABASE_URL"
        value = os.getenv(key)
    else:
        key = "DEVELOPMENT_DATABASE_URL"
        if os.getenv("DATABASE_URL"):
            raise RuntimeError(
                "Clear DATABASE_URL before running localhost. Use --production only for production migrations."
            )
        settings = dotenv_values(root / ".env", interpolate=False, encoding="utf-8-sig")
        value = os.getenv(key) or settings.get(key)
    if not value:
        raise RuntimeError(
            f"Configure {key} before starting the application or running migrations."
        )
    return postgres_url(value, key)


def postgres_url(value, key):
    try:
        url = make_url(value)
    except (ArgumentError, ValueError):
        raise ValueError(f"Invalid {key}. Copy the PostgreSQL URL only.") from None
    if (
        url.get_backend_name() not in ("postgres", "postgresql")
        or not url.host
        or not url.database
    ):
        raise ValueError(f"{key} must specify a PostgreSQL host and database.")
    if url.host.endswith(".neon.tech") and url.query.get("sslmode") not in {
        "require",
        "verify-ca",
        "verify-full",
    }:
        raise ValueError(f"Use the Neon TLS connection string for {key}.")
    return url.set(drivername="postgresql+psycopg")
