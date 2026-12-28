"""One-time transfer of the original, pre-account local journal."""

from getpass import getpass

from sqlalchemy import inspect, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .app.core.security import create_user
from .app.database.session import engine
from .app.schemas.auth import Credentials
from .scripts.legacy import import_document


def transfer(target, credentials):
    if target.dialect.name != "sqlite":
        raise ValueError("The pre-account import is local only.")
    with Session(target.execution_options(write=True)) as db, db.begin():
        row = inspect(db.connection()).has_table("journal") and db.scalar(
            text("SELECT data FROM journal WHERE id=1")
        )
        if not row:
            raise ValueError("No unclaimed local journal found.")
        user = create_user(db, credentials)
        import_document(db, user, row)
        db.execute(text("DELETE FROM journal WHERE id=1"))


if __name__ == "__main__":
    email = input("New account email: ").strip()
    password = getpass("Password (8-256 characters): ")
    if password != getpass("Repeat password: "):
        raise SystemExit("Passwords differ.")
    try:
        transfer(engine(), Credentials(email=email, password=password))
    except IntegrityError:
        raise SystemExit(
            "Account already exists or import conflicts with existing records."
        ) from None
    except ValueError:
        raise SystemExit(
            "Check credentials and unclaimed journal. Nothing was moved."
        ) from None
    print("Journal transferred. Sign in with your new account.")
