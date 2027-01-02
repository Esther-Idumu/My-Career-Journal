import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx

from backend.app import main
from backend.app.core.config import database_url
from backend.scripts.migrate_journal_data import migrate
from backend.tests.postgres import temporary_engine


class JournalTests(unittest.IsolatedAsyncioTestCase):
    @patch.dict(
        os.environ, {"DATABASE_URL": "", "VERCEL": "", "DEVELOPMENT_DATABASE_URL": ""}
    )
    def test_local_database_selection(self):
        with (
            tempfile.TemporaryDirectory() as folder,
            patch("backend.app.core.config.root", Path(folder)),
        ):
            with (
                patch.dict(os.environ, DEVELOPMENT_DATABASE_URL=""),
                self.assertRaisesRegex(RuntimeError, "DEVELOPMENT_DATABASE_URL"),
            ):
                database_url()
            (Path(folder) / ".env").write_text(
                "DEVELOPMENT_DATABASE_URL=postgresql://dev.example/journal?sslmode=require",
                encoding="utf-8-sig",
            )
            self.assertEqual(database_url().host, "dev.example")
            with patch.dict(os.environ, VERCEL="1"), self.assertRaises(RuntimeError):
                database_url()
            with patch.dict(
                os.environ, DATABASE_URL="postgresql://override.example/journal"
            ):
                with self.assertRaisesRegex(RuntimeError, "Clear DATABASE_URL"):
                    database_url()
                self.assertEqual(database_url(production=True).host, "override.example")
                with patch.dict(os.environ, VERCEL="1"):
                    self.assertEqual(database_url().host, "override.example")
            with (
                patch.dict(
                    os.environ, DEVELOPMENT_DATABASE_URL="sqlite:///journal.sqlite"
                ),
                self.assertRaises(ValueError),
            ):
                database_url()

    @patch.dict(
        os.environ, {"DATABASE_URL": "", "VERCEL": "", "DEVELOPMENT_DATABASE_URL": ""}
    )
    def test_setup_development(self):
        from backend.scripts import setup_development as setup

        with (
            tempfile.TemporaryDirectory() as folder,
            patch.object(setup, "root", Path(folder)),
            patch("backend.app.core.config.root", Path(folder)),
            patch.object(
                setup,
                "getpass",
                return_value="postgresql://user:pw%40ss@dev.example/journal?sslmode=require",
            ),
            patch.object(setup, "make_engine"),
            patch("builtins.input", return_value="development"),
        ):
            setup.main()
            self.assertEqual(database_url().password, "pw@ss")

    @patch.dict(os.environ, {"DATABASE_URL": "", "VERCEL": "1"})
    def test_vercel_requires_persistent_database(self):
        with self.assertRaisesRegex(RuntimeError, "DATABASE_URL"):
            database_url()

    async def test_journal(self):
        target = temporary_engine()
        self.addCleanup(target.dispose)
        await self.check_journal(target)

    async def check_journal(self, target):
        migrate(target)
        with patch("backend.app.routes.dependencies.engine", return_value=target):
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=main.app),
                base_url="https://test/api/",
            ) as client:

                async def call(method, path, expected=200, **data):
                    response = await client.request(method, path, json=data or None)
                    self.assertEqual(response.status_code, expected, path)
                    if expected == 200:
                        return response.json()

                await call("GET", "me", 401)
                account = {"email": "test@example.org", "password": "testpass"}
                await call("POST", "register", 403, **account)
                client.headers["x-journal"] = "1"
                await call(
                    "POST", "register", 422, email=account["email"], password="testpas"
                )
                bad = await client.post(
                    "register", json={**account, "password": "private"}
                )
                self.assertEqual(bad.status_code, 422)
                self.assertNotIn("private", bad.text)
                await call("POST", "register", 413, **account, extra="a" * 270000)
                await call("POST", "register", **account)
                user = await call("GET", "me")
                client.headers["x-account"] = user["id"]
                areas = await call("GET", "areas")
                work = areas[0]["id"]
                art = await call("POST", "areas", name="Art", color="#112233")
                await call("POST", "areas", 409, name="art", color="#123456")
                await call("PATCH", "areas/" + art["id"], version=1, color="#778899")
                common = {"title": "A & B", "area_id": work}
                day = "2027-01-31"
                entry = dict(
                    **common,
                    entry_date=day,
                    description="Test <example>\n" * 150,
                    next_steps="Release",
                )
                for path in (
                    "entries?date=0",
                    "entries?limit=201",
                    "entries?page=0",
                    "reports/pdf?start=2027-01-02&end=2027-01-01",
                ):
                    await call("GET", path, 422)
                await call(
                    "POST",
                    "goals",
                    422,
                    **common,
                    start_date="2027-02-01",
                    target_date=day,
                )
                await call("POST", "entries", 422, **entry, owner=user["id"])
                await call("POST", "entries", 422, **{**entry, "description": " "})
                await call(
                    "PATCH", "preferences", 422, version=1, calendar_scene="invalid"
                )
                self.assertEqual(await call("GET", "entries"), [])
                entry["description"] += "O'Brien wrote SELECT * FROM logs; " + chr(
                    0x1F4D3
                )
                created = await call("POST", "entries", **entry)
                self.assertEqual(created["description"], entry["description"])
                url = "entries/" + created["id"]
                await call("PATCH", url, version=1, title="Updated")
                await call("PATCH", url, 409, version=1, title="Stale")
                self.assertEqual(
                    (await call("GET", "entries?date=" + day + "&area_id=" + work))[0][
                        "title"
                    ],
                    "Updated",
                )
                self.assertEqual(await call("GET", "entries?page=2&limit=1"), [])
                pdf = "reports/pdf?start=" + day + "&end=" + day
                self.assertTrue((await client.get(pdf)).content.startswith(b"%PDF"))
                await call("GET", pdf + "&area_id=" + art["id"], 404)
                goal = await call("POST", "goals", **common, target_date=day)
                await call(
                    "PATCH", "goals/" + goal["id"], 422, version=1, status="unknown"
                )
                self.assertIsNotNone(
                    (
                        await call(
                            "PATCH",
                            "goals/" + goal["id"],
                            version=1,
                            status="completed",
                        )
                    )["completed_at"]
                )
                self.assertEqual(goal["period_type"], "custom")
                annual = await call(
                    "POST",
                    "goals",
                    **common,
                    period_type="yearly",
                    target_date=day,
                    priority="high",
                )
                self.assertEqual(
                    (annual["start_date"], annual["target_date"]),
                    ("2027-01-01", "2027-12-31"),
                )
                child = await call(
                    "POST",
                    "goals",
                    **common,
                    period_type="quarterly",
                    target_date=day,
                    parent_goal_id=annual["id"],
                )
                self.assertEqual(child["target_date"], "2027-03-31")
                await call(
                    "PATCH",
                    "goals/" + annual["id"],
                    422,
                    version=1,
                    parent_goal_id=child["id"],
                )
                await call(
                    "PATCH", "goals/" + child["id"], 422, version=1, area_id=art["id"]
                )
                await call("DELETE", "goals/" + annual["id"] + "?version=1", 204)
                detached = await call("GET", "goals/" + child["id"])
                self.assertIsNone(detached["parent_goal_id"])
                self.assertEqual(detached["version"], 2)
                review = await call(
                    "POST",
                    "reviews",
                    **common,
                    questions=["Old?"],
                    interval_value=1,
                    interval_unit="months",
                    next_review_date=day,
                )
                path = "reviews/" + review["id"]
                result = await call(
                    "POST",
                    path + "/submissions",
                    version=1,
                    answers=["Yes"],
                    submitted_date=day,
                )
                self.assertEqual(result["next_review_date"], "2027-02-28")
                updated = await call("PATCH", path, version=2, questions=["New?"])
                self.assertEqual(
                    updated["history"][0]["answers"][0]["question_snapshot"], "Old?"
                )
                repeated = await call(
                    "POST",
                    path + "/submissions",
                    version=3,
                    answers=["Again"],
                    submitted_date=day,
                )
                self.assertEqual(repeated["next_review_date"], "2027-02-28")
                self.assertCountEqual(
                    [
                        (a["question_snapshot"], a["answer"])
                        for h in repeated["history"]
                        for a in h["answers"]
                    ],
                    [("Old?", "Yes"), ("New?", "Again")],
                )
                await call("DELETE", "areas/" + work + "?version=1", 409)
                await call(
                    "DELETE", "areas/" + work + "?version=1&move_to=" + art["id"], 204
                )
                for group in ("entries", "goals", "reviews"):
                    self.assertEqual(
                        (await call("GET", group))[0]["area_id"], art["id"]
                    )
                await call(
                    "PATCH",
                    "preferences",
                    version=1,
                    accent_color="#ef683e",
                    calendar_scene="Forest",
                )
                await call("POST", "logout")
                await call("GET", pdf, 401)
                await call("POST", "login", **account)
                pref = await call("GET", "preferences")
                self.assertEqual(pref["calendar_scene"], "Forest")
                self.assertEqual(pref["recent_colors"], ["#ef683e", "#173967"])
                self.assertEqual((await call("GET", "areas"))[-1]["color"], "#778899")
                await call(
                    "POST", "register", email="other@example.org", password="testpass"
                )
                await call("POST", "entries", 409, **entry)
                del client.headers["x-account"]
                client.headers["x-account"] = (await call("GET", "me"))["id"]
                await call("GET", url, 404)
                other_area = (await call("GET", "areas"))[0]["id"]
                await call(
                    "POST",
                    "goals",
                    422,
                    title="Private",
                    target_date=day,
                    area_id=other_area,
                    parent_goal_id=goal["id"],
                )
                await call("GET", pdf, 404)
                await call("POST", "entries", 404, **{**entry, "area_id": art["id"]})
                self.assertEqual(await call("GET", "entries"), [])
                await call("POST", "login", **account)
                client.headers["x-account"] = user["id"]
                await call("DELETE", url + "?version=3", 204)
                await call("GET", url, 404)
