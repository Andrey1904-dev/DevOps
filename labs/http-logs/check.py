"""Сверка учебной выгрузки HTTP без обращения к сервисам."""
import csv
from pathlib import Path


def outcome(pair):
    if "gateway" not in pair:
        return "нет записи gateway, итог для клиента неизвестен"
    gateway = pair["gateway"]
    if int(gateway["status"]) >= 500:
        return "отказ"
    if gateway["status"] == "200":
        if int(gateway["duration_ms"]) > 1000:
            return "медленный успех"
        return "успех"
    return "статус вне условий упражнения"


def main():
    requests = {}
    with Path(__file__).with_name("http.csv").open(encoding="utf-8", newline="") as log:
        for row in csv.DictReader(log):
            pair = requests.setdefault(row["request_id"], {})
            if row["service"] in pair:
                raise ValueError("Повторная запись службы. Уточни номер попытки.")
            pair[row["service"]] = row

    for request_id, pair in sorted(requests.items()):
        print(request_id)
        for service in ("orders", "gateway"):
            if service in pair:
                row = pair[service]
                print(f"  {service} — HTTP {row['status']}, {row['duration_ms']} мс")
        print("  Вывод —", outcome(pair))


if __name__ == "__main__":
    main()
