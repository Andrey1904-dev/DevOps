"""Проверка решений и пары доказательств из учебной передачи смены."""
import csv
import sys
from pathlib import Path


def main(args):
    if len(args) != 6:
        sys.exit("Укажи шесть полей отчёта в порядке из урока.")
    release, before, order, receipt, after, cause = (a.casefold() for a in args)
    with Path(__file__).with_name("events.csv").open(encoding="utf-8") as source:
        events = {row["id"].casefold(): row for row in csv.DictReader(source)}
    first = events.get(order, {})
    second = events.get(receipt, {})
    paired = (
        first.get("event") == "order" and second.get("event") == "receipt"
        and first["version"] == second["version"] == "v1"
        and first["request_id"] != "-" and first["request_id"] == second["request_id"]
        and "201" in first["detail"] and first["time"] <= second["time"]
    )
    decisions = [
        (release == "стоп", "Сравни ошибки v2 с порогом допуска."),
        (before == "ждать", "К 16:03 есть только проверка здоровья службы."),
        (paired, "Свяжи успешный заказ на v1 с подтверждением по одному request_id."),
        (after == "закрыть" and paired, "Закрытие требует пары доказательств."),
        (cause == "гипотеза", "Отдели комментарий оператора от измерений."),
    ]
    for i, (ok, hint) in enumerate(decisions, 1):
        print(i, "верно" if ok else hint)
    if not all(ok for ok, _ in decisions):
        return 1
    print(f"Передача смены: v2 остановлена. Заказ {first['request_id']} на v1 "
          f"подтверждён в {second['time']}. Причина сбоя требует проверки.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
