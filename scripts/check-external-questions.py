"""Read the pinned course through Git, without running any external lesson code."""
import json
import re
import subprocess
import sys
from pathlib import Path

REV = "cfaf1980f7021b3a7d0a79abc23f42cee48f2724"
ROOT = Path(__file__).resolve().parents[1]


def read_at(repo, path):
    return subprocess.check_output(
        ["git", "-C", str(repo), "show", f"{REV}:{path}"]
    ).decode("utf-8")


def check_file(raw, lesson, kind, seen):
    data = json.loads(raw)
    items = data["questions"]
    sizes = (30, 35) if kind == "quiz" else (12,)
    if data["lesson"] != lesson or len(items) not in sizes:
        raise ValueError(f"{lesson}: неверный урок или число карточек")
    numbers = set()
    for item in items:
        key = item["id"]
        if not key or key in seen:
            raise ValueError(f"{lesson}: повтор или пустой ID {key}")
        seen.add(key)
        if kind == "open":
            number = item["n"]
            if number <= 0 or number in numbers or not item["q"].strip() or not item["answer"].strip():
                raise ValueError(f"{key}: проверь номер, вопрос и ответ")
            numbers.add(number)
            continue
        options = {o["id"] for o in item["options"]}
        correct = set(item["correct"])
        if (len(options) != len(item["options"]) or not correct <= options
                or len(correct) != len(item["correct"]) or not correct
                or item["type"] not in ("single", "multiple")
                or (item["type"] == "single") != (len(correct) == 1)
                or not item["text"].strip() or not item["explain"].strip()):
            raise ValueError(f"{key}: проверь варианты, ключи и объяснение")
    return len(items)


def main(repo):
    registry = (ROOT / "docs/EXTERNAL_DEVOPS_AUDIT.md").read_text(encoding="utf-8")
    seen = set()
    totals = [0, 0]
    for topic, size in [(7, 7), (8, 11), (9, 7), (10, 8)]:
        counts = [0, 0]
        for index in range(1, size + 1):
            lesson = f"{topic}.{index}"
            paths = re.findall(r"^\| " + re.escape(lesson) + r" \| \[([^\]]+)\]", registry, re.M)
            if len(paths) != 1 or not read_at(repo, paths[0]).strip():
                raise ValueError(f"{lesson}: проверь реестр и исходник")
            for column, kind in enumerate(("quiz", "open")):
                path = f"_data/questions/devops/{kind}/{topic:02}-{index:02}.json"
                counts[column] += check_file(read_at(repo, path), lesson, kind, seen)
        print(f"Тема {topic}: quiz {counts[0]}, open {counts[1]}")
        totals = [x + y for x, y in zip(totals, counts)]
    print(f"Итого: quiz {totals[0]}, open {totals[1]}. Проверена только структура.")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Передай путь к локальному репозиторию внешнего курса")
    main(Path(sys.argv[1]))
