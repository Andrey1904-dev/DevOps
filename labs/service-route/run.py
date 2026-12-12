"""One NEXUS service, two transports. The default opens no listening socket."""
import argparse
import hashlib
import http.client
import json
import os
from pathlib import Path
import runpy
import secrets
import socket
import subprocess
import tempfile
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / "labs/portfolio/starter/app.py"


class Local:
    label = "Обработчик Python через пару сокетов, без Linux и TCP"

    def __init__(self):
        self.handler = runpy.run_path(str(APP))["Handler"]

    def probe(self, release, path, candidate=False):
        client, server = socket.socketpair()
        with client, server, patch.dict(os.environ, RELEASE=release):
            client.settimeout(3)
            server.settimeout(3)
            client.sendall(f"GET {path} HTTP/1.0\r\n\r\n".encode("ascii"))
            client.shutdown(socket.SHUT_WR)
            self.handler(server, ("127.0.0.1", 0), None)
            server.shutdown(socket.SHUT_WR)
            with http.client.HTTPResponse(client) as response:
                response.begin()
                data = response.read()
                return response.status, data.decode() if response.status == 200 else None


def ask(prompt, accepted, hint, independent=False):
    while True:
        answer = input(prompt + " > ").strip()
        if answer == "?":
            if independent:
                print("На экзамене подсказок нет. Для тренировки запусти заново.")
            else:
                print(hint)
            continue
        if answer in accepted:
            return answer
        if independent:
            raise ValueError("Разбор не подтверждён. Сопоставь контракт и журнал, затем повтори.")
        print("Пока не сходится. Введи ? для подсказки.")


def exercise(engine, first, folder):
    print(engine.label)
    print("Контракт: GET /health → HTTP 200 и точная версия. Исходная версия v1.")
    print("Пример: HTTP 200 с телом v3 доказывает ответ сервиса, но не выпуск v2.")
    print("В первой смене доступна подсказка по знаку ?. Во второй отвечай самостоятельно.")
    evidence = {"mode": engine.label, "source_sha256": hashlib.sha256(APP.read_bytes()).hexdigest(),
                "events": [], "reports": []}
    if hasattr(engine, "images"):
        evidence["images"] = engine.images
    log = folder / "events.jsonl"

    def record(step, release, path, expected):
        status, body = engine.probe(release, path, candidate=step == "после изменения")
        row = dict(id=len(evidence["events"]) + 1, step=step, path=path,
                   expected=expected, status=status, body=body)
        if hasattr(engine, "container"):
            row.update(container=engine.container, image=engine.image)
        evidence["events"].append(row)
        with log.open("a", encoding="utf-8") as stream:
            print(json.dumps(row, ensure_ascii=False), file=stream)
        print(f"#{row['id']} {step} GET {path} ожидали {expected} | HTTP {status} | тело {body!r}")
        return row

    def confirm(step, version, path="/health"):
        row = record(step, version, path, version)
        if (row["status"], row["body"]) != (200, version + "\n"):
            raise ValueError("Фактический ответ нарушает контракт. Этап остановлен.")
        return row

    confirm("исходный", "v1")
    confirm("проверка кандидата", "v2")
    for number, fault in enumerate([first, 1 - first], 1):
        solo = number == 2
        print("Экзамен. Новый случай без подсказок." if solo else "Практика. Подсказка по запросу.")
        print(f"Смена {number}. Цель v2. Найди расхождение в новой проверке.")
        path, version = [("/healthz", "v2"), ("/health", "v1")][fault]
        broken = record("после изменения", version, path, "v2")
        if (broken["status"], broken["body"]) != [(404, None), (200, "v1\n")][fault]:
            raise ValueError("Сбой отличается от условий упражнения. Изучи журнал.")
        reason = ask("Какое поле расходится с контрактом (путь / версия)?",
                     (["путь", "версия"][fault],),
                     "Сначала сравни адрес с /health. При совпадении сравни тело с ожидаемой версией.", solo)
        ask("Что безопаснее сейчас (расширить / откатить)?", ("откатить",),
            "До выяснения причины верни последний проверенный вариант.", solo)
        target = "/health"
        if solo:
            target = ask("Какой путь запросишь после отката?", ("/health",), "", True)
            ask("Напиши ожидаемый код и версию через пробел", ("200 v1",), "", True)
        restored = confirm("возврат конфигурации", "v1", target)
        print("Доказательства — номера записей сбоя и возврата через пробел.")
        ask("Какие две записи приложишь?", (f"{broken['id']} {restored['id']}",),
            "Нужны номера после # из текущей смены, без самого знака.", solo)
        explanation = input("Объясни своими словами, что сломалось и чем подтверждён возврат. Без секретов > ").strip()
        if len(explanation.split()) < 4:
            raise ValueError("Нужно объяснение наблюдения и проверки восстановления.")
        evidence["reports"].append(dict(reason=reason, incident=broken["id"],
                                        recovery=restored["id"], explanation=explanation))
    report = folder / "report.json"
    report.write_text(json.dumps(evidence, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("Проверены ответы HTTP и номера записей. Смысл объяснений требует разбора с наставником.")
    print("Отчёт:", report)
    return evidence


def introduction():
    topics = json.loads((ROOT / "content/service-route.json").read_text(encoding="utf-8"))
    topic = next(item for item in topics if item["id"] == "build")
    print("1. Теория.", topic["why"])
    print("Пример.", topic["example"])
    print("2. Мини-тест.", topic["question"])
    for i, choice in enumerate(topic["choices"], 1):
        print(i, choice)
    while input("Введи номер ответа > ").strip() != str(topic["right"] + 1):
        print(topic["mistake"])
    print("Верно. Теперь сравни реальные ответы обработчика с контрактом.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--linux", action="store_true", help="Локальный Docker с готовым базовым образом")
    args = parser.parse_args()
    introduction()
    base = ROOT / ".local/service-route"
    base.mkdir(parents=True, exist_ok=True)
    folder = Path(tempfile.mkdtemp(dir=base))
    print("Локальная папка попытки:", folder)
    first = secrets.randbelow(2)
    def session(engine):
        exercise(engine, first, folder)
        if input("Отдельный финальный инцидент без подсказок? Введи да или нажми Enter для выхода > ").strip().lower() == "да":
            from incident import final_incident
            final_incident(engine, folder)

    if args.linux:
        from linux import sandbox
        with sandbox(APP) as engine:
            session(engine)
    else:
        session(Local())


if __name__ == "__main__":
    try:
        main()
    except (EOFError, KeyboardInterrupt):
        raise SystemExit("Попытка прервана. Итог не засчитан.")
    except (OSError, ValueError, RuntimeError, subprocess.TimeoutExpired) as error:
        raise SystemExit(str(error))
