import asyncio
import os
import unittest
from unittest.mock import patch

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session
from starlette.requests import Request

from backend.app.main import app
from backend.app.models.account import RateLimit
from backend.app.services import limits
from backend.scripts.migrate_journal_data import migrate
from backend.tests.postgres import temporary_engine


class LimitTests(unittest.IsolatedAsyncioTestCase):
    def test_addresses(self):
        request = Request(
            {
                "type": "http",
                "client": ("127.0.0.1", 42),
                "headers": [
                    (b"x-forwarded-for", b"192.0.2.5"),
                    (b"x-vercel-forwarded-for", b"2001:db8::7"),
                ],
            }
        )
        with patch.dict(os.environ, VERCEL=""):
            self.assertEqual(limits.client_network(request), "127.0.0.1")
        with patch.dict(os.environ, VERCEL="1"):
            self.assertEqual(limits.client_network(request), "2001:db8::/64")

    async def test_limits(self):
        target = temporary_engine()
        self.addCleanup(target.dispose)
        await self.check_limits(target)

    async def check_limits(self, target):
        migrate(target)
        with (
            patch("backend.app.routes.dependencies.engine", return_value=target),
            patch(
                "backend.app.core.security.derive",
                side_effect=lambda c, s: c.password.get_secret_value().encode(),
            ) as derive,
            patch.object(limits, "time", return_value=10000) as clock,
            patch.object(limits.secrets, "randbelow", return_value=1),
        ):
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app, client=("192.0.2.1", 42)),
                base_url="https://test/api/",
                headers={"x-journal": "1"},
            ) as client:
                account = {"email": "limits@example.org", "password": "eight123"}
                wrong = {"email": "LIMITS@example.org", "password": "wrong123"}

                async def post(path, data, expected):
                    r = await client.post(path, json=data)
                    self.assertEqual(r.status_code, expected, path)
                    return r

                await post("register", account, 200)
                await post("login", wrong, 401)
                await post("login", account, 200)
                for _ in range(5):
                    await post("login", wrong, 401)
                calls = derive.call_count
                blocked = await post("login", account, 429)
                self.assertEqual(blocked.headers["retry-after"], "900")
                self.assertEqual(derive.call_count, calls)
                clock.return_value += 850
                self.assertEqual(
                    (await post("login", account, 429)).headers["retry-after"], "50"
                )
                clock.return_value += 50
                await post("login", account, 200)
                with patch.dict(limits.POLICIES, login_ip=(1, 900), register=(1, 3600)):
                    await post("login", wrong, 429)
                    await post("register", account, 429)
                with patch.dict(limits.POLICIES, pdf=(1, 600)):
                    report = "reports/pdf?start=2026-01-01&end=2026-01-02"
                    self.assertEqual((await client.get(report)).status_code, 404)
                    self.assertEqual((await client.get(report)).status_code, 429)
                clock.return_value += 61
                with patch.dict(limits.POLICIES, api=(3, 60)):
                    results = await asyncio.gather(
                        *(client.get("me") for _ in range(7))
                    )
                    self.assertEqual(
                        sorted(r.status_code for r in results), [200] * 3 + [429] * 4
                    )
                    await post("logout", {}, 200)
                clock.return_value += 3601
                with patch.object(limits.secrets, "randbelow", return_value=0):
                    self.assertEqual((await client.get("me")).status_code, 401)
                with Session(target) as db:
                    rows = db.scalars(select(RateLimit)).all()
                    self.assertEqual(len(rows), 1)
                    self.assertEqual(len(rows[0].key), 32)
