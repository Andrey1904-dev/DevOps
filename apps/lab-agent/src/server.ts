import { createServer, type IncomingMessage } from "node:http";
import { randomBytes, randomInt } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  allowedRequest,
  checkerFailure,
  MAX_PAIRING_FAILURES,
  CONTAINER,
  createArgs,
  IMAGE,
  ORIGIN,
  PORT,
  sameSecret,
  sessionValid,
} from "./security.ts";
const run = promisify(execFile);
const pairingCode = String(randomInt(100000, 1000000));
let pairingExpires = Date.now() + 5 * 60_000;
let pairingFailures = 0;
let session: { token: string; expires: number } | undefined;
let labExpires = 0;
let busy = false;
const docker = (args: string[]) =>
  run("docker", args, { timeout: 30_000, maxBuffer: 64 * 1024 });
async function ownedContainer() {
  const result = await docker([
    "inspect",
    "--format",
    '{{index .Config.Labels "devops-academy.lab"}}',
    CONTAINER,
  ]);
  if (result.stdout.trim() !== "navigation-files")
    throw new Error("Имя занято чужим контейнером; агент не изменяет его");
}
async function stop() {
  await ownedContainer();
  await docker(["rm", "-f", CONTAINER]);
  labExpires = 0;
}
async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 2048) throw new Error("Слишком большой запрос");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString() || "{}") as Record<
    string,
    unknown
  >;
}
const page = `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>DevOps Academy · локальная лаборатория</title><style>body{font:18px system-ui;max-width:760px;margin:40px auto;padding:20px;background:#111a18;color:#e7eee8}button,input{font:inherit;padding:12px;margin:5px}pre{white-space:pre-wrap;background:#22302a;padding:20px}button{cursor:pointer}label{display:block}p{line-height:1.6}</style><h1>Локальная Linux-лаборатория</h1><p>Реальный изолированный контейнер. Это отдельный локальный интерфейс. Встроенного терминала пока нет: команды выполняются вручную в Terminal на Mac.</p><p>Начните только после уроков mkdir, printf, перенаправления и cat. Задание: в /workspace создайте reports/status.txt со строкой NEXUS ready.</p><label>Код из окна запуска агента <input id="code" inputmode="numeric" autocomplete="off"></label><button id="pair">Подключить на 15 минут</button><div id="controls" hidden><button data-action="start">Создать лабораторию</button><button data-action="check">Проверить результат</button><button data-action="reset">Сбросить мои учебные файлы</button><button data-action="stop">Завершить и удалить лабораторию</button><button id="export">Скачать последнюю проверку</button><p>После запуска откройте Terminal и выполните:</p><pre>docker exec -it ${CONTAINER} bash</pre></div><button id="health">Диагностика Docker</button><pre id="result" role="status">Агент слушает только 127.0.0.1. Код сопряжения действует 5 минут.</pre><script>let token='',last=null;const out=document.querySelector('#result');async function call(action,data={}){try{const r=await fetch('/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-Academy-Session':token},body:JSON.stringify(data)});const v=await r.json();out.textContent=JSON.stringify(v,null,2);if(v.token){token=v.token;document.querySelector('#controls').hidden=false;document.querySelector('#pair').disabled=true;}if(action==='check'&&r.ok)last=v;return v}catch(e){out.textContent='Ошибка соединения с локальным агентом: '+e.message;}}document.querySelector('#pair').onclick=()=>call('pair',{code:document.querySelector('#code').value});document.querySelector('#health').onclick=()=>call('health');document.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>{if((b.dataset.action==='reset'||b.dataset.action==='stop')&&!confirm('Удалить временные данные этой лаборатории?'))return;call(b.dataset.action)});document.querySelector('#export').onclick=()=>{if(!last){out.textContent='Сначала выполните проверку';return}const url=URL.createObjectURL(new Blob([JSON.stringify(last,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='academy-lab-result.json';a.click();URL.revokeObjectURL(url)};</script></html>`;
const server = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'",
  );
  const json = (status: number, value: unknown) => {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
    });
    res.end(JSON.stringify(value));
  };
  if (!allowedRequest(req.headers.host, req.headers.origin))
    return json(403, { error: "Недопустимые Host или Origin" });
  if (req.url === "/" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(page);
    return;
  }
  if (
    req.method !== "POST" ||
    req.headers.origin !== ORIGIN ||
    req.headers["content-type"] !== "application/json"
  )
    return json(403, { error: "Требуется локальный POST JSON" });
  try {
    if (req.url === "/pair") {
      if (pairingFailures >= MAX_PAIRING_FAILURES)
        return json(429, {
          error:
            "Сопряжение заблокировано после 5 неверных попыток. Перезапустите агент локально.",
        });
      const data = await body(req);
      if (pairingFailures >= MAX_PAIRING_FAILURES)
        return json(429, {
          error: "Сопряжение заблокировано. Перезапустите агент локально.",
        });
      if (Date.now() >= pairingExpires)
        return json(403, {
          error: "Код истёк или уже использован. Перезапустите агент локально.",
        });
      if (
        !sameSecret(
          typeof data.code === "string" ? data.code : undefined,
          pairingCode,
        )
      ) {
        pairingFailures += 1;
        return json(pairingFailures >= MAX_PAIRING_FAILURES ? 429 : 403, {
          error:
            pairingFailures >= MAX_PAIRING_FAILURES
              ? "Сопряжение заблокировано после 5 неверных попыток. Перезапустите агент локально."
              : "Неверный код сопряжения.",
        });
      }
      pairingExpires = 0;
      session = {
        token: randomBytes(32).toString("hex"),
        expires: Date.now() + 15 * 60_000,
      };
      return json(200, session);
    }
    if (
      !sessionValid(
        typeof req.headers["x-academy-session"] === "string"
          ? req.headers["x-academy-session"]
          : undefined,
        session,
      )
    )
      return json(401, {
        error: "Сначала локальное сопряжение. Сессия действует 15 минут.",
      });
    if (busy)
      return json(409, { error: "Предыдущая операция ещё выполняется" });
    busy = true;
    try {
      if (req.url === "/health") {
        const result = await docker(["info", "--format", "{{json .}}"]);
        const info = JSON.parse(result.stdout);
        let imageAvailable = false;
        try {
          await docker(["image", "inspect", IMAGE]);
          imageAvailable = true;
        } catch {
          /* explicit state */
        }
        return json(200, {
          docker: true,
          architecture: info.Architecture,
          arm64: ["aarch64", "arm64"].includes(info.Architecture),
          imageAvailable,
          labExpires: labExpires || null,
          message: imageAvailable
            ? "Образ готов"
            : "Соберите доверенный образ по docs/LABORATORIES.md",
        });
      }
      if (req.url === "/start") {
        const expires = Date.now() + 30 * 60_000;
        await docker(createArgs(expires));
        labExpires = expires;
        return json(200, {
          labId: "navigation-files",
          mode: "real-container",
          expiresAt: new Date(labExpires).toISOString(),
          terminal: "docker exec -it " + CONTAINER + " bash",
        });
      }
      if (req.url === "/check") {
        try {
          await ownedContainer();
          let passed = false;
          let output = "";
          try {
            output = (
              await docker(["exec", CONTAINER, "/opt/academy/check.sh"])
            ).stdout;
            passed = true;
          } catch (error) {
            const feedback = checkerFailure(error);
            if (!feedback) throw error;
            output = feedback;
          }
          return json(200, {
            schemaVersion: 1,
            labId: "navigation-files",
            labVersion: "1.0.0",
            source: "personal-local-agent",
            independentCertification: false,
            status: "checked",
            attemptId: randomBytes(16).toString("hex"),
            checkedAt: new Date().toISOString(),
            passed,
            feedback: output.trim(),
          });
        } catch {
          return json(503, {
            status: "execution-error",
            error:
              "Проверка не выполнена. Проверьте Docker и состояние лаборатории. Результат обучения не записан.",
          });
        }
      }
      if (req.url === "/reset") {
        await ownedContainer();
        await docker(["exec", CONTAINER, "/opt/academy/reset.sh"]);
        return json(200, { reset: true });
      }
      if (req.url === "/stop") {
        await stop();
        return json(200, { stopped: true });
      }
      return json(404, { error: "Операция не поддерживается" });
    } finally {
      busy = false;
    }
  } catch (error) {
    return json(400, {
      error: (error as Error).message.replace(/\n/g, " ").slice(0, 500),
    });
  }
});
const timer = setInterval(async () => {
  if (labExpires && Date.now() >= labExpires && !busy) {
    busy = true;
    try {
      await stop();
    } catch {
      console.error(
        "Не удалось очистить лабораторию: выполните локально docker rm -f " +
          CONTAINER,
      );
    } finally {
      busy = false;
    }
  }
}, 10_000);
timer.unref();
// Recover TTL after a previous process crash; never touch a container without our label.
try {
  await ownedContainer();
  const result = await docker([
    "inspect",
    "--format",
    '{{index .Config.Labels "devops-academy.expires"}}',
    CONTAINER,
  ]);
  const expires = Number(result.stdout.trim());
  labExpires = Number.isFinite(expires) && expires > 0 ? expires : Date.now();
} catch {
  /* No owned lab exists or Docker is unavailable. */
}
server.listen(PORT, "127.0.0.1", () =>
  console.log(
    `DevOps Academy: ${ORIGIN}\nЛокальный код сопряжения (5 минут): ${pairingCode}\nНе передавайте код другим приложениям. Срок лаборатории 30 минут. Данные временные.`,
  ),
);
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.once(signal, () => {
    server.close();
    clearInterval(timer);
    if (labExpires) stop().finally(() => process.exit());
    else process.exit();
  });
