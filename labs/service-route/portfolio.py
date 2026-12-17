"""Local portfolio release using the learner's checked CI image and real HTTP."""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile

from linux import Linux, build_image, docker
from receipt import check_challenge, issue
from run import APP, ROOT


def verify(project, run):
    raw = subprocess.check_output(
        ["node", str(ROOT / "scripts/portfolio/verify-run.mjs"), str(project), run],
        timeout=30, cwd=ROOT, text=True)
    data = json.loads(raw)
    if data["runId"] != run or not re.fullmatch("sha256:[0-9a-f]{64}", data["imageId"]):
        raise ValueError("Неверная связь запуска с образом.")
    return data


def release(engine, folder, ci, ask=input):
    original = engine.images["v1"]
    candidate = ci["imageId"]
    if candidate == original:
        raise ValueError("Для выпуска нужны разные образы.")
    engine.images["v2"] = candidate
    rows = []
    for phase, version, image in (("baseline", "v1", original), ("release", "v2", candidate),
                                  ("rollback", "v1", original)):
        print("Этап", phase, "· исходный образ", original, "· кандидат", candidate)
        chosen = ask("Какой полный ID запустить и какой путь проверить? Через пробел > ").split()
        if chosen != [image, "/health"]:
            raise ValueError("Выбран другой образ или неверный путь.")
        status, body = engine.probe(version, chosen[1], candidate=version == "v2")
        if engine.image != image or status != 200 or body != version + "\n":
            raise ValueError("Контракт выпуска не выполнен.")
        row = dict(phase=phase, image=engine.image, container=engine.container,
                   status=status, body=body, path=chosen[1])
        print(json.dumps(row, ensure_ascii=False))
        with (folder / "release.jsonl").open("a", encoding="utf-8") as log:
            print(json.dumps(row), file=log)
        rows.append(row)
    if len({r["container"] for r in rows}) != 3:
        raise ValueError("Нужны три отдельных запуска.")
    proof = ask("Укажи ID контейнеров выпуска и отката по порядку > ").split()
    if proof != [r["container"] for r in rows[1:]]:
        raise ValueError("Доказательства относятся к другой попытке.")
    reason = ask("Объясни, как доказал возврат исходной версии > ").strip()
    if len(reason.split()) < 4:
        raise ValueError("Запиши объяснение для защиты.")
    return dict(ci=ci, events=rows, proof=proof, reason=reason, explanation_review="pending")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("token")
    parser.add_argument("run")
    parser.add_argument("--project", type=Path, default=ROOT / ".local/portfolio/nexus-production-release")
    args = parser.parse_args()
    check_challenge(args.token)
    if not re.fullmatch("[0-9a-f-]{36}", args.run):
        raise ValueError("Укажи runId из локальной сборки.")
    if (os.getenv("DOCKER_HOST") or os.getenv("BUILDX_BUILDER") or
            not docker("context", "inspect", "--format", "{{.Endpoints.docker.Host}}").startswith("unix://")):
        raise ValueError("Нужен локальный Docker.")
    project = args.project.resolve()
    ci = verify(project, args.run)
    base = ROOT / ".local/portfolio-runs"
    folder = Path(tempfile.mkdtemp(dir=base, prefix="release-"))
    print("Журнал попытки", folder)
    engine = Linux()
    try:
        engine.images["v1"] = build_image(APP.read_bytes(), "v1")
        result = release(engine, folder, ci)
        if verify(project, args.run) != ci:
            raise ValueError("Проект изменился во время выпуска.")
    finally:
        engine.stop()
    report = folder / "release-report.json"
    report.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
    issue(report, args.token, "portfolio")


if __name__ == "__main__":
    try:
        main()
    except (OSError, EOFError, ValueError, RuntimeError, subprocess.SubprocessError) as error:
        raise SystemExit(f"Выпуск не подтверждён. {error}")
