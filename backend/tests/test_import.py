import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException

from backend.app import storage
from backend.app.auth import Credentials, create_account
from backend.import_journal import transfer


class ImportTest(unittest.TestCase):
    def test_private_transfer(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(storage, "db", Path(folder)/"test.sqlite"):
            with closing(storage.local_connection()) as con:
                data = '{"version":42,"areas":["Animation"]}'
                with con:
                    con.execute("CREATE TABLE journal (id INTEGER PRIMARY KEY, data TEXT)")
                    con.execute("INSERT INTO journal VALUES(1,?)", (data,))
                    first = Credentials(email="first@example.org", password="test password 1")
                    create_account(con, first)
                with self.assertRaises(HTTPException):
                    transfer(con, first)
                transfer(con, Credentials(email="owner@example.org", password="test password 2"))
                self.assertEqual([r[0] for r in con.execute("SELECT data FROM accounts ORDER BY id")],
                                 [None, data])
                with self.assertRaises(ValueError):
                    transfer(con, first)
