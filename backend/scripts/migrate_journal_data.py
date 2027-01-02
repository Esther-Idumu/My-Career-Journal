"""Run from repository root with python -m backend.scripts.migrate_journal_data."""

import argparse
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import text

from ..app.core.config import database_url
from ..app.database.base import Base
from ..app.database.session import make_engine
from ..app.models import account, review  # noqa: F401


def migrate(target, dry_run=False):
    config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    with target.connect() as con, con.begin() as tx:
        con.execute(text("SELECT pg_advisory_xact_lock(408190673)"))
        config.attributes["connection"] = con
        command.upgrade(config, "head")
        counts = {
            table.name: con.scalar(text("SELECT count(*) FROM " + table.name))
            for table in Base.metadata.sorted_tables
        }
        if dry_run:
            tx.rollback()
        return counts


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--dry-run", action="store_true")
    mode.add_argument("--apply", action="store_true")
    parser.add_argument(
        "--production",
        action="store_true",
        help="Explicitly target DATABASE_URL instead of development",
    )
    args = parser.parse_args()
    url = database_url(production=args.production)
    print("Migration target", url.host, url.database)
    print(migrate(make_engine(url), args.dry_run))
    print("Dry run rolled back." if args.dry_run else "Migration committed.")
