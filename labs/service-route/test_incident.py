from contextlib import redirect_stdout
import io
import json
from itertools import product
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from incident import resolve
from run import Local


class FinalIncident(unittest.TestCase):
    def attempt(self, channel, field, target, reject=None, engine=None):
        with tempfile.TemporaryDirectory() as work, redirect_stdout(io.StringIO()):
            folder = Path(work)
            report = folder / "incident-report.json"
            other = "south" if channel == "north" else "north"
            value = "/health" if field == "path" else target
            answers = [f"{channel} {field} {value}", "Исправляю только канал с отклонением.",
                       None, "Оба ответа совпали с контрактом."]
            if reject is not None:
                answers[reject] = [f"{other} {field} {value}", "", "old old old", ""][reject]

            def read(_):
                text = answers.pop(0)
                if text is not None:
                    return text
                records = [json.loads(row) for row in (folder / "incident.jsonl").read_text().splitlines()]
                ids = {(r["phase"], r["channel"]):r["id"] for r in records}
                return " ".join([ids["before",channel], ids["after",channel], ids["after",other]])

            with patch("builtins.input", read):
                if reject is not None:
                    with self.assertRaises(ValueError):
                        resolve(engine or Local(), folder, channel, field, target)
                    self.assertFalse(report.exists())
                else:
                    resolve(engine or Local(), folder, channel, field, target)
                    data = json.loads(report.read_text())
                    self.assertEqual(data["explanation_review"], "pending")
                    self.assertEqual(len(data["events"]), 4)
                    for event in data["events"][2:]:
                        self.assertEqual((event["path"],event["status"],event["body"]),
                                         ("/health", 200, target+"\n"))

    def test_variants(self):
        for args in product(("north","south"), ("path","release"), ("v1","v2")):
            with self.subTest(case=args):
                self.attempt(*args)

    def test_wrong_channel_missing_explanations_and_stale_proof(self):
        for i in range(4):
            with self.subTest(failure=i):
                self.attempt("north", "path", "v2", i)


if __name__ == "__main__":
    unittest.main()
