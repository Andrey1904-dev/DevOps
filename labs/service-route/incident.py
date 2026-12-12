"""A separate incident with disposable client configuration and real HTTP responses."""
import json
import secrets


def resolve(engine, folder, broken, kind, expected):
    channels = ("north", "south")
    previous = "v1" if expected == "v2" else "v2"
    config = {name: {"path": "/health", "release": expected} for name in channels}
    config[broken][kind] = "/ready" if kind == "path" else previous
    settings = folder / "channels.json"
    settings.write_text(json.dumps(config, indent=2), encoding="utf-8")
    print("Финальный инцидент. Два канала обращаются к одному сервису NEXUS.")
    print("Клиенты получают разные результаты. Требование для обоих каналов — GET /health, HTTP 200,", expected)
    print("Разрешена одна правка в копии настроек этой попытки. Параметры — path и release.")
    print("Путь к настройкам:", settings)
    events = []

    def inspect(phase):
        current = json.loads(settings.read_text(encoding="utf-8"))
        results = {}
        for name in channels:
            target = current[name]
            path = target["path"]
            release = target["release"]
            if path not in ("/health", "/ready") or release not in ("v1", "v2"):
                raise ValueError("Настройки за пределами учебного контракта.")
            status, body = engine.probe(release, path)
            key = secrets.token_hex(3)
            row = dict(id=key, channel=name, phase=phase, path=path, status=status,
                       body=body, release=release)
            if hasattr(engine, "image"):
                row.update(image=engine.image, container=engine.container)
            events.append(row)
            with (folder / "incident.jsonl").open("a", encoding="utf-8") as log:
                print(json.dumps(row, ensure_ascii=False), file=log)
            print(f"{key} | {name} | GET {path} | HTTP {status} | тело {body!r}")
            results[name] = (key, status == 200 and body == expected + "\n" and path == "/health")
        return results

    before = inspect("before")
    if {name for name, (_, ok) in before.items() if not ok} != {broken}:
        raise ValueError("Начальное состояние отличается от условий инцидента.")
    change = input("Назови канал, поле и новое значение через пробел > ").split()
    if len(change) != 3:
        raise ValueError("Нужны три поля.")
    channel, field, value = change
    allowed = {"path": ("/health", "/ready"), "release": ("v1", "v2")}
    if channel not in channels or value not in allowed.get(field, ()):
        raise ValueError("Недопустимое изменение.")
    reason = input("Объясни причину, выбранное изменение и риск для второго канала > ").strip()
    if len(reason.split()) < 4:
        raise ValueError("Нужно объяснение до изменения.")
    config[channel][field] = value
    settings.write_text(json.dumps(config, indent=2), encoding="utf-8")
    after = inspect("after")
    if channel != broken or field != kind or not all(ok for _, ok in after.values()):
        raise ValueError("Оба канала не восстановлены. Итоговый отчёт не сформирован.")
    ids = input("ID исходного сбоя, новой проверки исправленного канала и контрольного запроса второго > ").split()
    other = next(name for name in channels if name != broken)
    if ids != [before[broken][0], after[broken][0], after[other][0]]:
        raise ValueError("Записи не доказывают восстановление обеих сторон.")
    result = input("Сформулируй итог для следующей смены по полученным ответам > ").strip()
    if len(result.split()) < 4:
        raise ValueError("Нужен вывод по наблюдаемым ответам.")
    report = folder / "incident-report.json"
    report.write_text(json.dumps(dict(mode=engine.label, expected=expected, events=events,
        change=change, reason=reason, proof=ids, result=result, explanation_review="pending"),
        ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("Контракт восстановлен. Объяснение ждёт проверки наставником.", report)


def final_incident(engine, folder):
    resolve(engine, folder, secrets.choice(("north", "south")),
            secrets.choice(("path", "release")), secrets.choice(("v1", "v2")))
