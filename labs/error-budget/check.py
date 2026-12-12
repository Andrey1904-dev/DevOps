"""Offline exercise for a 99.9% request SLO. No network or third-party packages."""
import csv
from pathlib import Path


def report(total, timeouts, invalid_json, slow):
    errors = timeouts + invalid_json + slow
    if min(total, timeouts, invalid_json, slow) < 0 or errors > total:
        raise ValueError("Проверь числа и исключи пересечение групп ошибок")
    if total == 0:
        return "нет данных", "запросов нет, доля успеха не определена"
    allowed = total // 1000
    balance = allowed - errors
    status = "выполнена" if balance >= 0 else "нарушена"
    detail = f"осталось {balance}" if balance >= 0 else f"превышение на {-balance}"
    return status, f"запросов {total}, допустимо ошибок {allowed}, фактически {errors}, {detail}"


def main():
    with Path(__file__).with_name("windows.csv").open(encoding="utf-8", newline="") as source:
        for row in csv.DictReader(source):
            status, details = report(*(int(row[key]) for key in
                                       ("total", "timeouts", "invalid_json", "slow")))
            print(f"{row['window']} — {details}. Итог: {status}.")


if __name__ == "__main__":
    main()
