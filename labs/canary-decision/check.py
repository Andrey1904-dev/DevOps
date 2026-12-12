"""Проверка решений по независимым окнам без управления выпуском."""
import csv
import sys
from pathlib import Path


def decision(requests, errors):
    if not 0 <= errors <= requests:
        raise ValueError("Проверь количество запросов и ошибок")
    if requests < 100:
        return "ждать"
    return "стоп" if errors * 100 >= 5 * requests else "дальше"


def main(answers):
    with Path(__file__).with_name("windows.csv").open(encoding="utf-8") as source:
        rows = list(csv.DictReader(source))
    if len(answers) != len(rows):
        sys.exit("Укажи по одному решению на окно в порядке CSV.")
    correct = True
    for row, answer in zip(rows, answers):
        n, errors = int(row["v2_requests"]), int(row["v2_errors"])
        ok = answer.lower() == decision(n, errors)
        correct &= ok
        hint = "верно" if ok else "проверь объём выборки и строгую границу 5%"
        print(f"{row['window']} — v2: запросов {n}, ошибок {errors}. {hint}")
    return 0 if correct else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
