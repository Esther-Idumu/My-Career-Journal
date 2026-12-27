import sqlite3
from pathlib import Path

root = Path(__file__).resolve().parents[2]
db = root / "journal.sqlite"


def connect():
    con = sqlite3.connect(db)
    con.row_factory = sqlite3.Row
    con.executescript("""
        CREATE TABLE IF NOT EXISTS accounts (
            id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE,
            salt BLOB NOT NULL, password_hash BLOB NOT NULL, data TEXT
        );
        CREATE TABLE IF NOT EXISTS sessions (
            digest BLOB PRIMARY KEY, owner INTEGER NOT NULL, expires INTEGER NOT NULL
        );
    """)
    return con
