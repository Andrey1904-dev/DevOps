import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {publishLab,publishedDigest} from "./publishLab";
import {composeLab} from "./composeLab";
import { attachTerminal } from "./terminal.ts";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const requireAsset = createRequire(import.meta.url);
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
  if(lab.id === "release-publish"){await publishLab("stop",Date.now());expirations.delete(lab.id);return;}
  if(lab.id === "compose-release"){await composeLab("stop",Date.now());expirations.delete(lab.id);return;}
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
const page = `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/xterm.css"><script src="/xterm.js"></script><title>DevOps Academy · локальная лаборатория</title><style>body{font:18px system-ui;max-width:760px;margin:40px auto;padding:20px;background:#111a18;color:#e7eee8}button,input,select{font:inherit;padding:12px;margin:5px;max-width:100%;box-sizing:border-box}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#22302a;padding:20px}button{cursor:pointer}label{display:block}p{line-height:1.6}</style><h1>Локальная Linux-лаборатория</h1><p>Реальный изолированный контейнер. Отдельный локальный интерфейс. После создания контейнера подключи терминал. Нужны уроки навигации, создания, копирования, перемещения, чтения и безопасного удаления файлов.</p><label>Лаборатория <select id="lab"><option value="navigation-files">Навигация и первый файл</option><option value="identity-report">Паспорт процесса</option><option value="shift-access">Права смены</option><option value="process-stall">Очередь замерла</option><option value="log-failure">Сорванная доставка</option><option value="linux-final-exam">Экзамен Linux · передача смены</option><option value="site-recovery">Сайт перестал отвечать</option><option value="network-loopback">Найди службу NEXUS</option><option value="network-final-exam">Экзамен сетей</option><option value="network-dns-tls">DNS и доверие TLS</option><option value="backup-recovery">Восстановление заказа</option><option value="bash-backup">Bash: безопасная копия</option><option value="git-merge">Git: передача смены</option><option value="python-report">Python: отчёт по инцидентам</option><option value="rest-report">API: отчёт по узлам</option><option value="sql-report">PostgreSQL: отчёт по узлам</option><option value="automation-exam">Экзамен автоматизации</option><option value="ansible-config">Ansible: конфигурация смены</option><option value="compose-release">Compose: Nginx 502</option><option value="release-publish">Registry: публикация и rollback</option><option value="first-day-files">Итоговая миссия: передача смены</option></select></label><details id="boss" hidden><summary>Босс · Геннадий уволился</summary><p>После передачи первой смены найди в /workspace/legacy две конфигурации. Открой каждую и выбери конфигурацию с большей revision. Сохрани её в /workspace/handover/server.conf и создай независимую копию в handover/backup/server.conf. Оставь исходники целыми.</p><label>Если рабочий файл повреждён, как поможет жёсткая ссылка на него?<select id="reason"><option value="">Выбери объяснение</option><option value="same">Оба имени указывают на одни данные, нужна отдельная копия</option><option value="restore">Второе имя хранит прежнюю версию</option></select></label><button id="bosscheck">Проверить босс-миссию</button></details><p id="task"></p><details id="recovery" hidden><summary>Четыре подсказки и объяснение причины</summary><button id="next-hint" type="button">Следующая подсказка</button><ol id="recovery-hints"></ol><label>Своими словами: почему сайт не отвечал и чем ты доказал восстановление?<textarea id="recovery-explanation" rows="4"></textarea></label><p>Объяснение сохраняется локально для разбора. Автопроверка оценивает только живой сервис.</p></details><label>Код из окна запуска агента <input id="code" inputmode="numeric" autocomplete="off"></label><button id="pair">Подключить на 15 минут</button><div id="controls" hidden><button data-action="start">Создать лабораторию</button><button data-action="deploy">Развернуть план release.json</button><button data-action="check">Проверить результат</button><button data-action="reset">Сбросить мои учебные файлы</button><button data-action="stop">Завершить и удалить лабораторию</button><button id="export">Скачать последнюю проверку</button><button id="connect">Подключить терминал</button><div id="console"></div><p>Альтернатива встроенному терминалу · Bash в WSL или Терминал macOS</p><pre id="terminal"></pre><p>Команда exit закрывает shell. Сброс и завершение удаляют временные данные выбранной лаборатории. Домашние файлы компьютера не подключены. Контейнер удаляется через 30 минут при работающем агенте.</p></div><button id="health">Диагностика Docker</button><pre id="result" role="status">Агент слушает только 127.0.0.1. Код сопряжения действует 5 минут.</pre><script>let token='',last=null;try{const saved=JSON.parse(localStorage.getItem('academy-agent-session')||'null');if(saved&&typeof saved.token==='string'&&Date.now()<saved.expires){token=saved.token;document.querySelector('#controls').hidden=false;document.querySelector('#pair').disabled=true}else localStorage.removeItem('academy-agent-session')}catch{localStorage.removeItem('academy-agent-session')}const out=document.querySelector('#result'),select=document.querySelector('#lab');const tasks={'site-recovery':'Сайт перестал отвечать. В изолированной среде NEXUS не даёт HTTP-ответ. Найди причину, восстанови /health и /dispatch, покажи результаты проверок. Время: 20–30 минут. Твои заметки в /workspace сохраняются при сбросе сбоя.','release-publish':'Подтверди исходную v1. В терминале опубликуй приложение: python3 /opt/academy/publish-release.py publish v2. Проверь /tmp/release.json, примени план кнопкой, reload Nginx и подтверди v2. Затем создай release.json с единственным полем release=v1, примени откат, reload и проверь v1.','compose-release':'Пользователь получает 502. Проверь curl http://app:8080/health и curl http://127.0.0.1:8081/health. Исправь upstream в /tmp/learner.conf, проверь nginx -t -c /tmp/learner.conf и перезагрузи nginx -s reload -c /tmp/learner.conf. Не запускай второй Nginx.','ansible-config':'Создай /workspace/site.yml для localhost connection local без become. Нужен каталог shift 750 и файл shift/service.conf 640 с двумя строками site=garage и port=8080. Повторный запуск без изменений должен давать changed=0, повреждённый файл должен восстанавливаться.','automation-exam':'Без подсказок подготовь report.sql и summarize.py. SQL возвращает total/failed по nodes. Python принимает входной JSON и путь отчёта, вычисляет total/failed. Повреждённый JSON должен дать ненулевой код и stderr без изменения прежнего отчёта. Проверь оба компонента самостоятельно.','sql-report':'Создай report.sql с SELECT, возвращающим одну строку: total и failed по таблице nodes. Проверь исходный и пустой набор. Подключение psql, база academy, пользователь learner, Unix socket /workspace.','rest-report':'Создай client.py: URL и путь отчёта передаются аргументами. Получи JSON-список через HTTP, вычисли total и failed. При HTTP-ошибке сохрани старый отчёт и верни ненулевой код со stderr. Базовый URL лежит в api.url; ресурс /api/nodes.','python-report':'Создай summarize.py. Аргументы: входной JSON и выходной JSON. Вход — список объектов name/status. Выход — объект total и failed. При повреждённом JSON верни ошибку в stderr и ненулевой код, сохрани прежний отчёт.','git-merge':'Создай repository с main. Зафиксируй status.txt со строкой NEXUS ready. В feature-backup добавь строку backup verified и коммит. Вернись в main, сохрани отдельный merge-коммит через --no-ff. Нужны минимум три коммита, чистое дерево и две строки.','bash-backup':'Создай /workspace/backup.sh: два аргумента — исходный файл и назначение. Копируй точные данные, корректно обрабатывай пробелы. Если источника нет, верни ненулевой код, сообщение в stderr и сохрани прежнее назначение. Запуск bash backup.sh источник назначение.','backup-recovery':'Прочитай /workspace/brief.txt и service.log. Выбери последний принятый снимок, восстанови данные и выполни проверку действия пользователя. Сохрани исходные доказательства.','network-dns-tls':'Запроси nexus.test A у DNS 127.0.0.1:1053 и сохрани краткий ответ в dns.txt. Получи https://nexus.test:8443/health с проверкой имени и доверия trust.pem, сохрани тело в health.txt. Используй --resolve для явного адреса. Не отключай проверку сертификата.','network-final-exam':'Доставка не проходит. Исследуй client.url и сетевое состояние. Восстанови доставку по /dispatch штатным клиентом /opt/academy/deliver.sh. Нужны квитанция и incident.txt с тремя полями через пробел и переводом строки. Укажи тип сбоя (wrong_host, wrong_path или wrong_port), фактический порт и полученный HTTP-код.','network-loopback':'Найди реальный TCP-порт через ss -ltn. Сохрани полный URL /health в endpoint.txt и ответ curl в health.txt.','linux-final-exam':'Прочитай /workspace/ticket.txt. Выполни условия самостоятельно. При сбросе ты получишь другой вариант.','log-failure':'Изучи shift.log. Запиши значения reason и path через пробел в diagnosis.txt. Восстанови источник из incoming.txt, повтори /opt/academy/export-job.sh и проверь delivery.txt.','process-stall':'Определи PID процесса /bin/sh /opt/academy/nexus-worker.sh и исходное состояние. Запиши PID и букву состояния через пробел в /workspace/diagnosis.txt. Возобнови работу того же процесса и проверь heartbeat.','shift-access':'Создай /workspace/shift/report.txt со строкой NEXUS online и переводом строки. Владелец управляет каталогом и редактирует файл. Группа просматривает каталог и читает файл. Остальным доступ закрыт. Файл не исполняемый.','identity-report':'Запиши в /workspace/identity.txt три строки: числовой UID, основной GID и имена групп текущего процесса в порядке id -Gn.','navigation-files':'Создайте в /workspace каталог reports и файл reports/status.txt со строкой NEXUS ready.','first-day-files':'Перейдите в /workspace/academy/handoff. Прочитайте notes.txt и keep.txt. Создайте active/status.txt со строкой NEXUS ready и переводом строки; скопируйте в backup/status.txt; переместите notes.txt в archive/notes.txt; прочитайте результат; удалите только obsolete.txt; сохраните keep.txt. Проверяется состояние файлов, сам факт чтения cat требует вашего объяснения.'};const containers=${JSON.stringify(Object.fromEntries(Object.values(LABS).map(l=>[l.id,l.container])))};document.querySelector('#bosscheck').onclick=()=>call('boss',{reason:document.querySelector('#reason').value});function selected(){document.querySelector('[data-action=deploy]').hidden=select.value!=='release-publish';document.querySelector('#boss').hidden=select.value!=='first-day-files';document.querySelector('#recovery').hidden=select.value!=='site-recovery';last=null;document.querySelector('#task').textContent=tasks[select.value];document.querySelector('#terminal').textContent='docker exec -it '+containers[select.value]+' bash';}let socket,term;function disconnect(){socket?.close();term?.dispose();socket=null;term=null}select.onchange=()=>{disconnect();selected()};document.querySelector('#connect').onclick=()=>{disconnect();const t=new Terminal({cols:80,rows:24});term=t;t.open(document.querySelector('#console'));const w=new WebSocket('ws://'+location.host+'/terminal/'+select.value,['academy',token]);socket=w;w.binaryType='arraybuffer';w.onopen=()=>t.focus();w.onmessage=e=>t.write(new Uint8Array(e.data));w.onclose=()=>{if(term===t)t.writeln('Терминал отключён')};t.onData(d=>{if(w.readyState===1)w.send(d)})};const hints=['Проверь, есть ли слушающий TCP-порт и отвечает ли /health.','Посмотри файл /workspace/service.conf: он управляет запуском только учебной службы.','Сопоставь значение mode с тем, что нужно для работы; после правки проверь HTTP заново.','Решение: запиши mode=run в /workspace/service.conf. Дождись запуска, затем проверь /health и /dispatch через адрес из api.url.'];let hintLevel=Number(localStorage.getItem('site-recovery-hint')||0);const hintList=document.querySelector('#recovery-hints');function renderHints(){hintList.innerHTML='';for(const h of hints.slice(0,hintLevel)){const li=document.createElement('li');li.textContent=h;hintList.append(li)}document.querySelector('#next-hint').disabled=hintLevel>=4}renderHints();document.querySelector('#next-hint').onclick=()=>{hintLevel=Math.min(4,hintLevel+1);localStorage.setItem('site-recovery-hint',String(hintLevel));renderHints()};const explanation=document.querySelector('#recovery-explanation');explanation.value=localStorage.getItem('site-recovery-explanation')||'';explanation.oninput=()=>localStorage.setItem('site-recovery-explanation',explanation.value);selected();async function call(action,data={}){try{const r=await fetch('/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-Academy-Session':token},body:JSON.stringify({...data,labId:select.value})});const v=await r.json();out.textContent=JSON.stringify(v,null,2);if(r.status===401){token='';localStorage.removeItem('academy-agent-session');document.querySelector('#controls').hidden=true;document.querySelector('#pair').disabled=false}if(v.token){token=v.token;localStorage.setItem('academy-agent-session',JSON.stringify({token:v.token,expires:v.expires}));document.querySelector('#controls').hidden=false;document.querySelector('#pair').disabled=true;}if(action==='check'||action==='boss'){last=r.ok?v:null;const parentOrigin=decodeURIComponent(location.hash.slice(1));if(last&&window.opener&&['http://127.0.0.1:4173','http://127.0.0.1:4174'].includes(parentOrigin))window.opener.postMessage({type:'academy-result',result:last},parentOrigin);}if(action==='reset'||action==='start'||action==='stop')last=null;return v}catch(e){out.textContent='Ошибка соединения с локальным агентом: '+e.message;}}document.querySelector('#pair').onclick=()=>call('pair',{code:document.querySelector('#code').value});document.querySelector('#health').onclick=()=>call('health');document.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>{if((b.dataset.action==='reset'||b.dataset.action==='stop')&&!confirm(select.value==='site-recovery'&&b.dataset.action==='reset'?'Вернуть только учебный сбой? Заметки в /workspace сохранятся.':'Удалить временные данные выбранной лаборатории?'))return;call(b.dataset.action)});document.querySelector('#export').onclick=()=>{if(!last){out.textContent='Сначала выполните проверку';return}const url=URL.createObjectURL(new Blob([JSON.stringify(last,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='academy-lab-result.json';a.click();URL.revokeObjectURL(url)};</script></html>`;
const server = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws://127.0.0.1:4318; base-uri 'none'; frame-ancestors 'none'",
  );
  const json = (status: number, value: unknown) => {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
    });
    res.end(JSON.stringify(value));
  };
  if (!allowedRequest(req.headers.host, req.headers.origin))
    return json(403, { error: "Недопустимые Host или Origin" });
  if (
    req.method === "GET" &&
    (req.url === "/xterm.js" || req.url === "/xterm.css")
  ) {
    const css = req.url.endsWith(".css");
    res.setHeader("Content-Type", css ? "text/css" : "application/javascript");
    res.end(
      readFileSync(
        css
          ? requireAsset.resolve("@xterm/xterm/css/xterm.css")
          : requireAsset.resolve("@xterm/xterm"),
      ),
    );
    return;
  }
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
        let info;
        try {
          const result = await docker(["info", "--format", "{{json .}}"]);
          info = JSON.parse(result.stdout);
        } catch {
          return json(503, {
            docker: false,
            status: "execution-error",
            error: "Docker недоступен. Проверь запуск Docker Desktop и команду docker info в том же терминале. На Windows проверь интеграцию Ubuntu с WSL2. Зачёт не изменён.",
          });
        }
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
        if(lab.id === "release-publish") await publishLab("start",expires);
        else if(lab.id === "compose-release") await composeLab("start",expires);
        else await docker(createArgs(expires, lab.id));
        expirations.set(lab.id as LabId, expires);
        if (lab.image !== "devops-academy-navigation:1" && lab.id !== "compose-release" && lab.id !== "release-publish")
          await docker(["exec", lab.container, "/opt/academy/ready.sh"]);
        return json(200, {
          labId: lab.id,
          mode: "real-container",
          expiresAt: new Date(expires).toISOString(),
          terminal: "docker exec -it " + lab.container + " bash",
        });
      }
      if (req.url === "/check" || req.url === "/boss") {
        const boss = req.url === "/boss";
        if (boss && lab.id !== "first-day-files")
          return json(400, { error: "Выбери лабораторию передачи смены" });
        try {
          await ownedContainer(lab);
          let passed = false;
          let output = "";
          try {
            if(lab.id === "release-publish") output=await publishLab("check",expirations.get(lab.id) ?? Date.now());
            else if(lab.id === "compose-release") output=await composeLab("check",Date.now());
            else output = (
              await docker([
                "exec",
                lab.container,
                boss
                  ? "/opt/academy/boss.sh"
                  : lab.id === "network-dns-tls" ? "/opt/academy/secure-check.sh" : lab.id === "backup-recovery" ? "/opt/academy/sysadmin-check.sh" : lab.id === "bash-backup" ? "/opt/academy/bash-check.sh" : lab.id === "git-merge" ? "/opt/academy/git-check.sh" : lab.id === "python-report" ? "/opt/academy/python-check.py" : lab.id === "rest-report" ? "/opt/academy/api-check.py" : lab.id === "sql-report" ? "/opt/academy/check.sh" : lab.id === "automation-exam" ? "/opt/academy/exam-check.sh" : lab.id === "ansible-config" ? "/opt/ansible/check.sh" : lab.id === "linux-final-exam"
                    ? "/opt/academy/exam-check.sh"
                    : lab.id === "process-stall"
                      ? "/opt/academy/process-check.sh"
                      : lab.id === "log-failure"
                        ? "/opt/academy/log-check.sh"
                        : lab.id === "identity-report"
                          ? "/opt/academy/identity.sh"
                          : lab.id === "shift-access"
                            ? "/opt/academy/access.sh"
                            : "/opt/academy/check.sh",
              ])
            ).stdout;
            passed = !boss || data.reason === "same";
            if (!passed)
              output =
                "Объясни, почему резервная копия должна быть независимой";
          } catch (error) {
            const feedback = checkerFailure(error);
            if (!feedback) throw error;
            output = feedback;
          }
          const result = {
            schemaVersion: 1,
            labId: boss ? "gennady-legacy" : lab.id,
            labVersion: lab.version,
            source: "personal-local-agent",
            independentCertification: false,
            status: "checked",
            attemptId: randomBytes(16).toString("hex"),
            checkedAt: new Date().toISOString(),
            passed,
            ...(passed && (lab.id === "linux-final-exam" || lab.id === "network-final-exam")
              ? { variantId: output.trim().split(" · ").at(-1) }
              : {}),
            ...(passed && lab.id === "release-publish" ? {variantId:publishedDigest()} : {}),
            feedback: output.trim(),
          };
          const directory = join(process.cwd(), ".local/first-job-receipts");
          await mkdir(directory, { recursive: true, mode: 0o700 });
          const digest = createHash("sha256").update(JSON.stringify(result, null, 2)).digest("hex");
          await writeFile(join(directory, result.attemptId + ".json"),
            JSON.stringify({kind: "lab", labId: result.labId, passed, digest, issued: Date.now()}), {flag: "wx", mode: 0o600});
          return json(200, result);
        } catch {
          return json(503, {
            status: "execution-error",
            error:
              "Проверка не выполнена. Проверьте Docker и состояние лаборатории. Результат обучения не записан.",
          });
        }
      }
      if (req.url === "/deploy") {
        if(lab.id !== "release-publish")return json(400,{error:"Выпуск доступен только в лаборатории публикации"});
        return json(200,{message:await publishLab("deploy",expirations.get(lab.id) ?? Date.now())});
      }
      if (req.url === "/reset") {
        await ownedContainer(lab);
        if(lab.id === "release-publish") await publishLab("reset",expirations.get(lab.id) ?? Date.now());
        else if(lab.id === "compose-release") await composeLab("reset",expirations.get(lab.id) ?? Date.now());
        else await docker(["exec", lab.container, "/opt/academy/reset.sh"]);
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
          "Не удалось завершить стенд. Проверьте владельца и завершите через агент только свою лабораторию " +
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
attachTerminal(
  server,
  (token) => (sessionValid(token, session) ? session!.expires : 0),
  async (id) => {
    const lab = getLab(id);
    const result = await docker([
      "inspect",
      "--format",
      '{{.Id}} {{index .Config.Labels "devops-academy.lab"}}',
      lab.container,
    ]);
    const [container, owner] = result.stdout.trim().split(" ");
    if (
      owner !== id ||
      !/^[0-9a-f]{64}$/.test(container) ||
      (expirations.get(id) ?? 0) <= Date.now()
    )
      throw new Error("Лаборатория недоступна");
    return container;
  },
);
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
      [...expirations.keys()].filter((id) => id !== "site-recovery").map((id) => stop(getLab(id))),
    ).finally(() => process.exit());
  });
