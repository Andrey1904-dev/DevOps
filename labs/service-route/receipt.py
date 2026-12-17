"""Bind a successful local checker run to a one-time browser challenge."""
import hashlib
import json
import re
import time
from pathlib import Path

RECEIPTS = Path(__file__).resolve().parents[2] / ".local/first-job-receipts"


def check_challenge(token):
    if not re.fullmatch(r"[a-f0-9]{32}", token):
        raise ValueError("Нужен код попытки из практикума.")


def issue(report, token, kind, directory=RECEIPTS):
    check_challenge(token)
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    data = report.read_bytes()
    receipt = dict(kind=kind, digest=hashlib.sha256(data).hexdigest(),
                   issued=int(time.time() * 1000))
    with (directory / (token + ".json")).open("x", encoding="utf-8") as file:
        json.dump(receipt, file)
    print("Для сверки выбери в браузере файл", report)
