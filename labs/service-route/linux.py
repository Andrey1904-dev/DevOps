"""Optional Linux run. Only the local Docker engine and pre-existing base image."""
from contextlib import contextmanager
import io
import json
import os
from pathlib import Path
import re
import subprocess
import tarfile

BASE = "devops-academy-compose:1"
LIMITS = ["--pull=never", "--network=none", "--read-only", "--cap-drop=ALL",
          "--security-opt=no-new-privileges", "--user=1000:1000", "--memory=128m",
          "--pids-limit=32", "--cpus=0.5", "--tmpfs=/tmp:rw,noexec,nosuid,size=8m"]
PROBE = """
import http.client,json,sys,time
for i in range(40):
    try:
        conn=http.client.HTTPConnection('127.0.0.1',8080,timeout=2)
        conn.request('GET',sys.argv[1])
        response=conn.getresponse()
        data=response.read()
        print(json.dumps([response.status,data.decode() if response.status==200 else None]))
        break
    except ConnectionRefusedError:
        if i==39: raise
        time.sleep(0.05)
    finally:
        conn.close()
"""


def docker(*args, data=None, timeout=30):
    result = subprocess.run(["docker", *args], input=data, capture_output=True, timeout=timeout)
    if result.returncode:
        raise RuntimeError(result.stderr.decode(errors="replace").strip() or "Ошибка Docker")
    return result.stdout.decode().strip()


def context(source, version):
    recipe = Path(__file__).with_name("Dockerfile").read_text().replace("VERSION_VALUE", version)
    archive = io.BytesIO()
    with tarfile.open(fileobj=archive, mode="w") as tar:
        for name, body in [("Dockerfile", recipe.encode()), ("app.py", source)]:
            info = tarfile.TarInfo(name)
            info.size = len(body)
            tar.addfile(info, io.BytesIO(body))
    return archive.getvalue()


def build_image(source, version):
    image = docker("build", "--network=none", "--pull=false", "-q", "-",
                   data=context(source, version), timeout=120)
    if not re.fullmatch("sha256:[0-9a-f]{64}", image):
        raise RuntimeError("Сборка не вернула полный ID образа")
    return image


class Linux:
    label = "Linux в Docker, HTTP на loopback внутри временного контейнера"

    def __init__(self):
        self.images = {}
        self.container = None

    def stop(self):
        if self.container:
            docker("rm", "-f", self.container)
            self.container = None

    def probe(self, release, path, candidate=False):
        self.stop()
        self.image = self.images["v2" if candidate else release]
        override = ["-e", "RELEASE=" + release] if candidate else []
        self.container = docker("run", "-d", *LIMITS, *override, self.image)
        if docker("inspect", "-f", "{{.Image}}", self.container) != self.image:
            raise RuntimeError("Идентификатор запущенного образа не совпадает со сборкой")
        return tuple(json.loads(docker("exec", self.container, "python3", "-c", PROBE, path)))


@contextmanager
def sandbox(app):
    engine = Linux()
    try:
        if os.environ.get("DOCKER_HOST") or os.environ.get("BUILDX_BUILDER"):
            raise RuntimeError("Нужен локальный контекст без переопределения Docker.")
        endpoint = docker("context", "inspect", "--format", "{{.Endpoints.docker.Host}}")
        if not endpoint.startswith("unix://"):
            raise RuntimeError("Требуется локальный Docker.")
        docker("image", "inspect", "-f", "{{.Id}}", BASE)
        source = app.read_bytes()
        # Run the same source inside the existing Linux image before packaging.
        bootstrap = ("import sys,threading,runpy,pathlib\n"
                     "pathlib.Path('/tmp/app.py').write_bytes(sys.stdin.buffer.read())\n"
                     "module=runpy.run_path('/tmp/app.py')\n"
                     "server=module['HTTPServer'](('127.0.0.1',8080),module['Handler'])\n"
                     "threading.Thread(target=server.serve_forever,daemon=True).start()\n")
        result = docker("run", "--rm", "-i", *LIMITS, "-e", "RELEASE=v1", BASE,
                        "python3", "-c", bootstrap + PROBE, "/health",
                        data=source)
        if json.loads(result) != [200, "v1\n"]:
            raise RuntimeError("Исходная проверка Linux не прошла")
        print("Linux до упаковки: GET /health → 200 v1")
        for version in ("v1", "v2"):
            image = build_image(source, version)
            engine.images[version] = image
            print(version, image)
        if engine.images["v1"] == engine.images["v2"]:
            raise RuntimeError("Получены одинаковые образы")
        yield engine
    finally:
        engine.stop()
