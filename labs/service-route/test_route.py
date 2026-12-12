import io
import json
from pathlib import Path
import tarfile
import tempfile
import unittest
from contextlib import redirect_stdout
from unittest.mock import patch

from run import APP, Local, exercise
from linux import context


class ServiceRoute(unittest.TestCase):
    def attempt(self, first, change=None, engine=None):
        reasons = ["путь", "версия"]
        responses = ["?", "неверно", reasons[first], "откатить", "3 4",
                     "Проверка дала другой результат, возврат подтверждён запросом.",
                     reasons[1-first], "откатить", "/health", "200 v1", "5 6",
                     "После возврата исходная версия снова отвечает."]
        if change:
            responses[change[0]] = change[1]
        with tempfile.TemporaryDirectory() as work, patch("builtins.input", side_effect=responses), redirect_stdout(io.StringIO()):
            path = Path(work)
            if change:
                with self.assertRaises(ValueError):
                    exercise(engine or Local(), first, path)
                self.assertFalse((path / "report.json").exists())
                return
            exercise(engine or Local(), first, path)
            report = json.loads((path / "report.json").read_text())
            rows = [json.loads(line) for line in (path / "events.jsonl").read_text().splitlines()]
            self.assertEqual(rows, report["events"])
            self.assertEqual([r["status"] for r in rows], [200,200,200 if first else 404,200,404 if first else 200,200])
            self.assertEqual(rows[1]["body"], "v2\n")
            self.assertEqual(rows[-1]["body"], "v1\n")
            self.assertEqual([r["reason"] for r in report["reports"]], [reasons[first], reasons[1-first]])

            if engine is not None:
                self.assertEqual([r["image"] for r in rows],
                                 [engine.images[v] for v in ("v1","v2","v2","v1","v2","v1")])
                self.assertEqual(len({r["container"] for r in rows}), 6)
            return rows

    def test_both_incident_orders(self):
        for first in (0,1):
            self.attempt(first)

    def test_wrong_decision_or_missing_proof_cannot_finish(self):
        for change in [(6,"путь"),(7,"расширить"),(8,"/bad"),(9,"200 v2"),(10,"3 4"),(11,"")]:
            with self.subTest(change=change):
                self.attempt(0,change)

    def test_build_context_contains_only_source_and_recipe(self):
        for version in ("v1","v2"):
            with tarfile.open(fileobj=io.BytesIO(context(APP.read_bytes(),version))) as archive:
                self.assertEqual(archive.getnames(), ["Dockerfile","app.py"])
                self.assertEqual(archive.extractfile("app.py").read(), APP.read_bytes())
                recipe = archive.extractfile("Dockerfile").read().decode()
                self.assertIn("ENV RELEASE="+version, recipe)
                self.assertNotIn("RUN ", recipe)


if __name__ == "__main__":
    unittest.main()
