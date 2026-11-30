import { createServer, type IncomingMessage } from "node:http";
import { randomBytes, randomInt } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  allowedRequest,
  checkerFailure,
  MAX_PAIRING_FAILURES,
  LABS,
  getLab,
  type LabId,
  createArgs,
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
const expirations = new Map<LabId, number>();
let busy = false;
const docker = (args: string[]) =>
  run("docker", args, { timeout: 30_000, maxBuffer: 64 * 1024 });
async function ownedContainer(lab = getLab()) {
  const result = await docker([
    "inspect",
    "--format",
    '{{index .Config.Labels "devops-academy.lab"}}',
    lab.container,
  ]);
  if (result.stdout.trim() !== lab.id)
    throw new Error("Имя занято чужим контейнером; агент не изменяет его");
}
async function stop(lab = getLab()) {
  await ownedContainer(lab);
  await docker(["rm", "-f", lab.container]);
  expirations.delete(lab.id as LabId);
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
const page = `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>DevOps Academy · локальная лаборатория</title><style>body{font:18px system-ui;max-width:760px;margin:40px auto;padding:20px;background:#111a18;color:#e7eee8}button,input,select{font:inherit;padding:12px;margin:5px;max-width:100%;box-sizing:border-box}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#22302a;padding:20px}button{cursor:pointer}label{display:block}p{line-height:1.6}</style><h1>Локальная Linux-лаборатория</h1><p>Реальный изолированный контейнер. Отдельный локальный интерфейс. Встроенного терминала пока нет: команды выполняются вручную в Terminal на Mac. Нужны уроки навигации, создания, копирования, перемещения, чтения и безопасного удаления файлов.</p><label>Лаборатория <select id="lab"><option value="navigation-files">Навигация и первый файл</option><option value="first-day-files">Итоговая миссия: передача смены</option></select></label><p id="task"></p><label>Код из окна запуска агента <input id="code" inputmode="numeric" autocomplete="off"></label><button id="pair">Подключить на 15 минут</button><div id="controls" hidden><button data-action="start">Создать лабораторию</button><button data-action="check">Проверить результат</button><button data-action="reset">Сбросить мои учебные файлы</button><button data-action="stop">Завершить и удалить лабораторию</button><button id="export">Скачать последнюю проверку</button><p>После запуска откройте Terminal и выполните:</p><pre id="terminal"></pre><p>Команда exit закрывает shell. Сброс и завершение удаляют временные данные выбранной лаборатории. Домашние файлы Mac не подключены. Контейнер удаляется через 30 минут при работающем агенте.</p></div><button id="health">Диагностика Docker</button><pre id="result" role="status">Агент слушает только 127.0.0.1. Код сопряжения действует 5 минут.</pre><script>let token='',last=null;const out=document.querySelector('#result'),select=document.querySelector('#lab');const tasks={'navigation-files':'Создайте в /workspace каталог reports и файл reports/status.txt со строкой NEXUS ready.','first-day-files':'Перейдите в /workspace/academy/handoff. Прочитайте notes.txt и keep.txt. Создайте active/status.txt со строкой NEXUS ready и переводом строки; скопируйте в backup/status.txt; переместите notes.txt в archive/notes.txt; прочитайте результат; удалите только obsolete.txt; сохраните keep.txt. Проверяется состояние файлов, сам факт чтения cat требует вашего объяснения.'};const containers={'navigation-files':'devops-academy-navigation','first-day-files':'devops-academy-first-day'};function selected(){last=null;document.querySelector('#task').textContent=tasks[select.value];document.querySelector('#terminal').textContent='docker exec -it '+containers[select.value]+' bash';}select.onchange=selected;selected();async function call(action,data={}){try{const r=await fetch('/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-Academy-Session':token},body:JSON.stringify({...data,labId:select.value})});const v=await r.json();out.textContent=JSON.stringify(v,null,2);if(v.token){token=v.token;document.querySelector('#controls').hidden=false;document.querySelector('#pair').disabled=true;}if(action==='check')last=r.ok?v:null;if(action==='reset'||action==='start'||action==='stop')last=null;return v}catch(e){out.textContent='Ошибка соединения с локальным агентом: '+e.message;}}document.querySelector('#pair').onclick=()=>call('pair',{code:document.querySelector('#code').value});document.querySelector('#health').onclick=()=>call('health');document.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>{if((b.dataset.action==='reset'||b.dataset.action==='stop')&&!confirm('Удалить временные данные выбранной лаборатории?'))return;call(b.dataset.action)});document.querySelector('#export').onclick=()=>{if(!last){out.textContent='Сначала выполните проверку';return}const url=URL.createObjectURL(new Blob([JSON.stringify(last,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='academy-lab-result.json';a.click();URL.revokeObjectURL(url)};</script></html>`;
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
    const data = await body(req);
    const lab = getLab(data.labId);
    if (busy)
      return json(409, { error: "Предыдущая операция ещё выполняется" });
    busy = true;
    try {
      if (req.url === "/health") {
        const result = await docker(["info", "--format", "{{json .}}"]);
        const info = JSON.parse(result.stdout);
        let imageAvailable = false;
        try {
          await docker(["image", "inspect", lab.image]);
          imageAvailable = true;
        } catch {
          /* explicit state */
        }
        return json(200, {
          docker: true,
          architecture: info.Architecture,
          arm64: ["aarch64", "arm64"].includes(info.Architecture),
          imageAvailable,
          labId: lab.id,
          labExpires: expirations.get(lab.id as LabId) || null,
          availableLabIds: Object.keys(LABS),
          message: imageAvailable
            ? "Образ готов"
            : "Соберите доверенный образ по docs/LABORATORIES.md",
        });
      }
      if (req.url === "/start") {
        const expires = Date.now() + 30 * 60_000;
        await docker(createArgs(expires, lab.id));
        expirations.set(lab.id as LabId, expires);
        if (lab.id === "first-day-files")
          await docker(["exec", lab.container, "/opt/academy/ready.sh"]);
        return json(200, {
          labId: lab.id,
          mode: "real-container",
          expiresAt: new Date(expires).toISOString(),
          terminal: "docker exec -it " + lab.container + " bash",
        });
      }
      if (req.url === "/check") {
        try {
          await ownedContainer(lab);
          let passed = false;
          let output = "";
          try {
            output = (
              await docker(["exec", lab.container, "/opt/academy/check.sh"])
            ).stdout;
            passed = true;
          } catch (error) {
            const feedback = checkerFailure(error);
            if (!feedback) throw error;
            output = feedback;
          }
          return json(200, {
            schemaVersion: 1,
            labId: lab.id,
            labVersion: lab.version,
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
        await ownedContainer(lab);
        await docker(["exec", lab.container, "/opt/academy/reset.sh"]);
        return json(200, { reset: true });
      }
      if (req.url === "/stop") {
        await stop(lab);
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
  if (busy) return;
  busy = true;
  try {
    for (const [id, expires] of expirations) {
      if (Date.now() < expires) continue;
      const lab = getLab(id);
      try {
        await stop(lab);
      } catch {
        console.error(
          "Не удалось очистить лабораторию: выполните локально docker rm -f " +
            lab.container,
        );
      }
    }
  } finally {
    busy = false;
  }
}, 10_000);
timer.unref();
// Recover TTL for each fixed allowlisted container after a previous crash.
for (const lab of Object.values(LABS)) {
  try {
    await ownedContainer(lab);
    const result = await docker([
      "inspect",
      "--format",
      '{{index .Config.Labels "devops-academy.expires"}}',
      lab.container,
    ]);
    const expires = Number(result.stdout.trim());
    expirations.set(
      lab.id as LabId,
      Number.isFinite(expires) && expires > 0 ? expires : Date.now(),
    );
  } catch {
    /* No owned lab exists, a foreign name is protected, or Docker is unavailable. */
  }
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
    Promise.allSettled(
      [...expirations.keys()].map((id) => stop(getLab(id))),
    ).finally(() => process.exit());
  });
