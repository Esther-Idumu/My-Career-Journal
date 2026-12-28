import json
import tempfile
import unittest
from pathlib import Path

from sqlalchemy import URL, inspect, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.app.core.security import authenticate, create_user, derive, digest
from backend.app.database.session import make_engine
from backend.app.models.account import LoginSession
from backend.app.models.journal import Area
from backend.app.schemas.auth import Credentials
from backend.import_journal import transfer
from backend.scripts.migrate_journal_data import migrate

first = Credentials(email="first@example.org", password="test password 1")


class ImportTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.target = make_engine(
            URL.create("sqlite", database=str(Path(folder.name) / "test.sqlite"))
        )
        self.addCleanup(self.target.dispose)

    def test_private_transfer(self):
        migrate(self.target)
        with Session(self.target) as db, db.begin():
            db.execute(text("CREATE TABLE journal (id INTEGER PRIMARY KEY, data TEXT)"))
            db.execute(
                text("INSERT INTO journal VALUES(1,:doc)"),
                {"doc": json.dumps({"version": 42, "areas": ["Animation"]})},
            )
            create_user(db, first)
        with self.assertRaises(IntegrityError):
            transfer(self.target, first)
        transfer(
            self.target,
            Credentials(email="owner@example.org", password="test password 2"),
        )
        with Session(self.target) as db:
            self.assertEqual(db.scalars(select(Area.name)).all(), ["Animation"])
        with self.assertRaises(ValueError):
            transfer(self.target, first)

    def test_legacy_conversion(self):
        self.check_conversion(self.target)

    def check_conversion(self, target):
        common = {"day": "2026-12-27", "area": "Work", "title": "Example"}
        doc = {
            "areas": ["Work"],
            "areaColors": {"Work": "#124388"},
            "dark": True,
            "recentColors": ["#221144"],
            "entries": [dict(**common, notes="Done")],
            "goals": [dict(**common, done=True)],
            "reviews": [
                dict(
                    **common,
                    interval=1,
                    unit="weeks",
                    questions=["New?"],
                    history=[
                        {
                            "day": "2026-12-20",
                            "answers": [{"q": "Previous?", "answer": "Yes"}],
                        }
                    ],
                )
            ],
        }
        salt = bytes(16)
        with target.begin() as con:
            con.execute(
                text(
                    "CREATE TABLE accounts(id INTEGER PRIMARY KEY,email TEXT,password_hash BYTEA,salt BYTEA,data TEXT)"
                )
            )
            con.execute(
                text(
                    "CREATE TABLE sessions(digest BYTEA,owner INTEGER,expires INTEGER)"
                )
            )
            con.execute(
                text(
                    "INSERT INTO accounts VALUES(1,:email,:hash,:salt,:doc),(2,'empty@example.org',:hash,:salt,NULL)"
                ),
                {
                    "email": first.email,
                    "hash": derive(first, salt),
                    "salt": salt,
                    "doc": json.dumps(doc),
                },
            )
            con.execute(
                text("INSERT INTO sessions VALUES(:token,1,2000000000)"),
                {"token": digest("sample")},
            )
        counts = migrate(target, True)
        self.assertNotIn("users", inspect(target).get_table_names())
        self.assertEqual(counts["review_answers"], 1)
        self.assertEqual(counts["areas"], 5)
        self.assertEqual(migrate(target), counts)
        self.assertEqual(migrate(target), counts)
        with Session(target) as db:
            user = authenticate(db, first)
            self.assertEqual(
                db.scalar(
                    select(LoginSession.user_id).where(
                        LoginSession.token_hash == digest("sample")
                    )
                ),
                user.id,
            )
            self.assertEqual(
                db.scalar(text("SELECT question_snapshot FROM review_answers")),
                "Previous?",
            )
            self.assertEqual(db.scalar(text("SELECT status FROM goals")), "completed")

    def test_invalid_data_rolls_back(self):
        with self.target.begin() as con:
            con.execute(
                text(
                    "CREATE TABLE accounts(id INTEGER PRIMARY KEY,email TEXT,password_hash BYTEA,salt BYTEA,data TEXT)"
                )
            )
            con.execute(
                text(
                    "INSERT INTO accounts VALUES(1,'a@example.org',:secret,:secret,'invalid')"
                ),
                {"secret": bytes(16)},
            )
        with self.assertRaises(ValueError):
            migrate(self.target)
        self.assertEqual(inspect(self.target).get_table_names(), ["accounts"])
