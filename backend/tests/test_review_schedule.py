from datetime import date
from unittest import TestCase

from backend.app.services.journal import next_review_date


class ScheduleTests(TestCase):
    def test_cadence(self):
        for due, submitted, count, unit, expected in [
            ("2027-01-01", "2027-01-01", 1, "days", "2027-01-02"),
            ("2027-01-01", "2027-01-18", 1, "weeks", "2027-01-22"),
            ("2027-01-01", "2027-01-18", 2, "weeks", "2027-01-29"),
            ("2027-02-28", "2027-02-28", 1, "months", "2027-03-31"),
            ("2027-03-31", "2027-09-12", 3, "months", "2027-09-30"),
            ("2028-02-29", "2028-02-29", 12, "months", "2029-02-28"),
        ]:
            with self.subTest(due=due, count=count):
                self.assertEqual(
                    next_review_date(
                        date.fromisoformat(due),
                        date.fromisoformat(submitted),
                        count,
                        unit,
                    ),
                    date.fromisoformat(expected),
                )
