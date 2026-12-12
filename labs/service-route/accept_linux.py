"""Noninteractive verification of the existing NEXUS Linux exercise."""
import json
from pathlib import Path
import tempfile

from linux import sandbox, build_image
from run import APP, exercise
from test_incident import FinalIncident
from test_route import ServiceRoute


def reject_wrong_image(engine):
    # A successfully built image with the wrong default release must fail HTTP acceptance.
    original = engine.images["v2"]
    wrong = build_image(APP.read_bytes(), "invalid")
    if wrong in engine.images.values():
        raise RuntimeError("Отрицательная сборка не отличается от рабочих")
    try:
        engine.images["v2"] = wrong
        with tempfile.TemporaryDirectory() as work:
            folder = Path(work)
            try:
                exercise(engine, 0, folder)
            except ValueError:
                rows = [json.loads(s) for s in (folder / "events.jsonl").read_text().splitlines()]
                if (len(rows) != 2 or rows[0]["body"] != "v1\n" or
                        rows[1]["image"] != wrong or rows[1]["status"] != 200 or
                        rows[1]["body"] != "invalid\n" or (folder / "report.json").exists()):
                    raise
                print("PASS: проверка отклонила именно неверную версию при HTTP 200")
            else:
                raise RuntimeError("Неверная сборка прошла проверку")
    finally:
        engine.images["v2"] = original


def main():
    with sandbox(APP) as engine:
        reject_wrong_image(engine)
        rows = ServiceRoute().attempt(0, engine=engine)
        for row in rows:
            print(row["step"], row["image"], row["status"], repr(row["body"]))
        print("PASS: проверены HTTP и возврат исходного ID в новых контейнерах")
        incident = FinalIncident()
        incident.attempt("north", "path", "v2", reject=0, engine=engine)
        incident.attempt("south", "release", "v1", reject=2, engine=engine)
        incident.attempt("south", "release", "v1", engine=engine)
        print("PASS: неверный канал и старые доказательства отклонены, восстановление проверено")


if __name__ == "__main__":
    main()
