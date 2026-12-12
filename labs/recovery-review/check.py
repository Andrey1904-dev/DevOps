"""Разбор одного учебного инцидента в пределах одного дня."""
import csv
import sys
from datetime import datetime, timedelta
from pathlib import Path


MINUTE = timedelta(minutes=1)


def rows(name):
    with Path(__file__).with_name(name).open(encoding="utf-8") as source:
        return list(csv.DictReader(source))


def time(value):
    return datetime.strptime(value, "%H:%M")


def main(answers):
    if len(answers) != 5:
        sys.exit("Нужны код копии, два интервала в минутах и два ответа да/нет.")
    events = {row["event"]: time(row["time"]) for row in rows("timeline.csv")}
    start = events["outage"]
    valid = [s for s in rows("snapshots.csv")
             if s["checksum"] == "ok" and s["opens"] == "yes"
             and time(s["complete_through"]) <= start]
    if not valid:
        sys.exit("Нет пригодной копии. Оценивать восстановление пока нельзя.")
    copy = max(valid, key=lambda s: time(s["complete_through"]))
    gap = (start - time(copy["complete_through"])) // MINUTE
    downtime = (events["order_confirmed"] - start) // MINUTE
    expected = [copy["copy"], str(gap), str(downtime),
                "да" if gap <= 5 else "нет", "да" if downtime <= 10 else "нет"]
    hints = ["проверь оба признака пригодности", "считай от точки данных до сбоя",
             "считай от сбоя до подтверждения заказа", "граница RPO включена",
             "сравни полный простой с целью RTO"]
    ok = True
    for i, (answer, value, hint) in enumerate(zip(answers, expected, hints), 1):
        match = answer.casefold() == value.casefold()
        ok &= match
        print(i, "верно" if match else hint)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
