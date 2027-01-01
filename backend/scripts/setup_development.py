"""Save a developer-provided PostgreSQL connection without printing its password."""

import os
from getpass import getpass

from dotenv import set_key
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from ..app.core.config import postgres_url, root
from ..app.database.session import make_engine


def main():
    if any(
        os.getenv(k) for k in ("VERCEL", "DATABASE_URL", "DEVELOPMENT_DATABASE_URL")
    ):
        raise SystemExit(
            "Clear VERCEL, DATABASE_URL and DEVELOPMENT_DATABASE_URL from this local terminal first."
        )
    key = "DEVELOPMENT_DATABASE_URL"
    value = getpass("Paste only the development PostgreSQL URL (hidden): ").strip()
    try:
        url = postgres_url(value, key)
    except ValueError as exc:
        raise SystemExit(str(exc)) from None
    if url.host.endswith("-pooler") or "-pooler." in url.host:
        raise SystemExit("Use the direct development connection for local migrations.")
    print("Host", url.host)
    print("Database", url.database)
    if (
        input(
            "Check the host against your development branch. Type development to save: "
        ).strip()
        != "development"
    ):
        raise SystemExit("No changes saved.")
    try:
        with make_engine(url).connect() as con:
            con.execute(text("SELECT 1"))
    except SQLAlchemyError:
        raise SystemExit(
            "Could not connect. Check the development URL and network. Nothing saved."
        ) from None
    set_key(root / ".env", key, value, quote_mode="always", encoding="utf-8-sig")
    print("Development connection verified and saved to the project .env file.")


if __name__ == "__main__":
    main()
