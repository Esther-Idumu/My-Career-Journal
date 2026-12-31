import unittest
from datetime import UTC, datetime
from uuid import uuid4

from pydantic import ValidationError

from backend.app.schemas import resources as dto
from backend.app.schemas.auth import Credentials, Registration


class ValidationTests(unittest.TestCase):
    def test_account(self):
        values = {"email": "Test+app@example.org", "password": " abcdef "}
        self.assertEqual(
            Registration(**values).password.get_secret_value(), values["password"]
        )
        for email in (
            "a..b@test.org",
            "bad@-example.com",
            "a@b..org",
            "missing.domain",
        ):
            with self.assertRaises(ValidationError):
                Registration(**{**values, "email": email})
        with self.assertRaises(ValidationError):
            Registration(**{**values, "password": " " * 8})
        with self.assertRaises(ValidationError):
            Credentials(**values, extra=True)

    def test_updates(self):
        for schema, fields in [
            (dto.EntryPatch, {"description": "x" * 20001}),
            (dto.EntryPatch, {"next_steps": "x" * 10001}),
            (dto.EntryPatch, {"entry_date": 0}),
            (dto.EntryPatch, {"entry_date": "2027-02-29"}),
            (dto.EntryPatch, {"title": "a\nb"}),
            (dto.EntryPatch, {"description": "a\x00b"}),
            (dto.EntryPatch, {"description": "  "}),
            (dto.EntryPatch, {"description": None}),
            (dto.EntryPatch, {"version": True, "title": "x"}),
            (dto.EntryPatch, {}),
            (dto.GoalPatch, {"description": "x" * 10001}),
            (dto.GoalPatch, {"user_id": uuid4()}),
            (dto.AreaPatch, {"name": " " * 2}),
            (dto.AreaPatch, {"color": "red"}),
            (dto.ReviewPatch, {"questions": ["x"] * 51}),
            (dto.ReviewPatch, {"questions": ["x" * 501]}),
            (dto.ReviewPatch, {"is_active": "true"}),
            (dto.ReviewPatch, {"interval_value": True}),
            (dto.ReviewPatch, {"interval_unit": "years"}),
            (dto.ReviewPatch, {"questions": [" "]}),
            (dto.PreferencePatch, {"calendar_scene": "Unknown"}),
            (dto.PreferencePatch, {"calendar_palette": "Blue"}),
            (dto.PreferencePatch, {"timezone": "invalid_zone"}),
            (dto.PreferencePatch, {"theme_mode": "auto"}),
            (
                dto.SubmissionCreate,
                {"submitted_date": "2026-12-31", "answers": ["x" * 10001]},
            ),
        ]:
            with (
                self.subTest(schema=schema, field=list(fields)),
                self.assertRaises(ValidationError),
            ):
                schema(**{"version": 1, **fields})

    def test_limits_and_legacy_read(self):
        dto.ReviewPatch(version=1, questions=["x" * 500] * 50)
        dto.EntryPatch(version=1, description="x" * 20000, entry_date="2028-02-29")
        dto.PreferencePatch(version=1, timezone="Africa/Lagos")
        stamp = datetime.now(UTC)
        row = dto.EntryOut(
            id=uuid4(),
            version=1,
            created_at=stamp,
            updated_at=stamp,
            title="Old",
            area_id=uuid4(),
            entry_date="2026-01-01",
            description="x" * 20001,
            next_steps="",
        )
        self.assertEqual(len(row.description), 20001)
