"""Create a new account for the legacy journal from the server console only."""
from contextlib import closing
from getpass import getpass

from fastapi import HTTPException
from pydantic import ValidationError

from .app.auth import Credentials, create_account
from .app.storage import local_connection


def transfer(con, credentials):
    with con:
        con.execute("BEGIN IMMEDIATE")
        legacy = con.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='journal'").fetchone()
        row = legacy and con.execute("SELECT data FROM journal WHERE id=1").fetchone()
        if not row:
            raise ValueError("No unclaimed local journal found.")
        create_account(con, credentials, row["data"])
        con.execute("DELETE FROM journal WHERE id=1")


if __name__ == "__main__":
    email = input("New account email: ").strip()
    password = getpass("Password (8–256 characters): ")
    if password != getpass("Repeat password: "):
        raise SystemExit("Passwords differ. No changes made.")
    try:
        with closing(local_connection()) as con:
            transfer(con, Credentials(email=email, password=password))
    except ValidationError:
        raise SystemExit("Check email and password length.") from None
    except HTTPException as exc:
        raise SystemExit(exc.detail) from None
    except ValueError as exc:
        raise SystemExit(str(exc)) from None
    print("Journal transferred. Sign in with your new account.")
