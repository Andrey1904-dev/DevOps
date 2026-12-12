"""Reject empty, skipped or unrelated Playwright reports from NEXUS acceptance."""
import json
from pathlib import Path
import sys


def specs(suite):
    yield from suite.get("specs", [])
    for child in suite.get("suites", []):
        yield from specs(child)


def passed(report):
    cases = list(specs(report))
    if report.get("errors") or len(cases) != 1:
        return False
    case = cases[0]
    tests = case.get("tests", [])
    if Path(case.get("file", "")).name != "service-route.spec.ts" or len(tests) != 1:
        return False
    test = tests[0]
    results = test.get("results", [])
    return (test.get("projectName") == "chromium" and test.get("expectedStatus") == "passed"
            and test.get("status") == "expected" and len(results) == 1
            and results[0].get("status") == "passed")


if __name__ == "__main__":
    if not passed(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))):
        sys.exit("Нет подтверждения одного успешного прогона NEXUS в Chromium.")
