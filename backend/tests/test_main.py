import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx
from backend.app import main, storage


class JournalTests(unittest.IsolatedAsyncioTestCase):
    @patch.dict(os.environ, {"DATABASE_URL": "", "VERCEL": "1"})
    def test_vercel_requires_persistent_database(self):
        with self.assertRaisesRegex(RuntimeError, "DATABASE_URL"):
            storage.connect()

    @patch.dict(os.environ, {"DATABASE_URL": "", "VERCEL": ""})
    async def test_journal(self):
        await self.check_journal()

    async def check_journal(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(storage, "db", Path(folder)/"test.sqlite"):
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=main.app),
                                         base_url="http://test") as client:
                url = "/api/journal"
                self.assertEqual((await client.get(url)).status_code, 401)
                client.headers["x-journal"] = "1"
                account = dict(email="test@example.org", password="testpass")
                short = {**account, "password": "testpas"}
                self.assertEqual((await client.post("/api/register", json=short)).status_code, 422)
                self.assertEqual((await client.post("/api/register", json=account)).status_code, 200)
                client.headers["x-account"] = "1"
                self.assertIsNone((await client.get(url)).json()["journal"])
                data = dict(version=0, areas=["Work"], areaColors={"Work":"#a442ba"}, goals=[], reviews=[], color="#ef683e",
                            dark=False, recentColors=["#ef683e", "#173967"], scene="Forest", palette="Mint", entries=[dict(day="2027-01-01", area="Work",
                            title="A & B", notes="Test <example>\n" * 150, next="Release")])
                self.assertEqual((await client.put(url, json=data)).status_code, 200)
                self.assertEqual((await client.get(url)).json()["journal"]["entries"], data["entries"])
                self.assertEqual((await client.put(url, json=data)).status_code, 409)
                report = "/api/report?start=2027-01-01&end=2027-01-01"
                pdf = await client.get(report + "&area=Work")
                self.assertTrue(pdf.content.startswith(b"%PDF"))
                self.assertEqual((await client.get(report + "&area=Other")).status_code, 404)
                self.assertEqual((await client.get(report.replace("2027", "2028"))).status_code, 404)

                client.cookies.clear()
                self.assertEqual((await client.get(report)).status_code, 401)
                self.assertEqual((await client.post("/api/login", json=account)).status_code, 200)
                self.assertEqual((await client.get(url)).json()["journal"]["scene"], "Forest")
                self.assertEqual((await client.get(url)).json()["journal"]["recentColors"], data["recentColors"])
                self.assertEqual((await client.get(url)).json()["journal"]["areaColors"], data["areaColors"])
                await client.post("/api/logout")
                self.assertEqual((await client.get(url)).status_code, 401)
                account["email"] = "other@example.org"
                await client.post("/api/register", json=account)
                self.assertIsNone((await client.get(url)).json()["journal"])
                self.assertEqual((await client.get(report)).status_code, 404)
                self.assertEqual((await client.put(url, json=data)).status_code, 409)
