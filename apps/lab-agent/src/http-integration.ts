import WebSocket from "ws";
import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { get } from "node:http";
import { once } from "node:events";
import assert from "node:assert/strict";
import { ORIGIN } from "./security.ts";
async function launch() {
  const child = spawn(
    process.execPath,
    ["--import", "tsx", "apps/lab-agent/src/server.ts"],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  const code = await new Promise<string>((resolve, reject) => {
    const timeout = setTimeout(() => {
      child.kill();
      reject(new Error("Agent startup timeout"));
    }, 15000);
    child.once("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    child.once("exit", () => {
      clearTimeout(timeout);
      reject(new Error("Agent exited during startup"));
    });
    child.stdout.on("data", (chunk) => {
      const match = chunk.toString().match(/сопряжения \(5 минут\): (\d{6})/);
      if (match) {
        clearTimeout(timeout);
        resolve(match[1]);
      }
    });
  });
  return {
    child,
    code,
    close: async () => {
      const done = once(child, "exit");
      child.kill("SIGTERM");
      await done;
    },
  };
}
const request = (
  path: string,
  token = "",
  origin = ORIGIN,
  data: object = {},
) =>
  fetch(ORIGIN + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
      "X-Academy-Session": token,
    },
    body: JSON.stringify(data),
  });
// Do not launch an agent over an existing user's lab: shutdown cleans recovered owned labs.
const existing = await promisify(execFile)("docker", [
  "ps",
  "-a",
  "--filter",
  "name=^/devops-academy-navigation$",
  "--format",
  "{{.Names}}",
]);
assert.equal(
  existing.stdout.trim(),
  "",
  "HTTP integration requires no preexisting lab",
);
const existingSecond = await promisify(execFile)("docker", [
  "ps",
  "-a",
  "--filter",
  "name=^/devops-academy-first-day$",
  "--format",
  "{{.Names}}",
]);
assert.equal(
  existingSecond.stdout.trim(),
  "",
  "HTTP integration requires no preexisting first-day lab",
);
const first = await launch();
try {
  assert.equal((await request("/health")).status, 401);
  assert.equal(
    (await request("/pair", "", "https://evil.example", { code: first.code }))
      .status,
    403,
  );
  const hostileHostStatus = await new Promise<number | undefined>(
    (resolve, reject) => {
      get(
        ORIGIN + "/",
        { headers: { Host: "evil.example:4318" } },
        (response) => {
          response.resume();
          resolve(response.statusCode);
        },
      ).once("error", reject);
    },
  );
  assert.equal(hostileHostStatus, 403);
  assert.equal(
    (await request("/pair", "", ORIGIN, { code: "000000" })).status,
    403,
  );
  const response = await request("/pair", "", ORIGIN, { code: first.code });
  assert.equal(response.status, 200);
  const session = (await response.json()) as { token: string };
  assert.equal(session.token.length, 64);
  assert.equal(
    (await request("/pair", "", ORIGIN, { code: first.code })).status,
    403,
  );
  const health = await request("/health", session.token);
  assert.equal(health.status, 200);
  assert.equal(((await health.json()) as { docker: boolean }).docker, true);
  assert.equal((await request("/unknown", session.token)).status, 404);
  assert.equal(
    (await request("/start", session.token, ORIGIN, { labId: "__proto__" }))
      .status,
    400,
  );
  assert.equal(
    (await request("/start", session.token, ORIGIN, { labId: "../../etc" }))
      .status,
    400,
  );
  const secondHealth = await request("/health", session.token, ORIGIN, {
    labId: "first-day-files",
  });
  assert.equal(secondHealth.status, 200);
  assert.equal(
    ((await secondHealth.json()) as { labId: string }).labId,
    "first-day-files",
  );
  const firstDay = { labId: "first-day-files" };
  assert.equal(
    (await request("/start", session.token, ORIGIN, firstDay)).status,
    200,
  );
  const firstDayNegative = await request(
    "/check",
    session.token,
    ORIGIN,
    firstDay,
  );
  assert.equal(firstDayNegative.status, 200);
  assert.equal(
    ((await firstDayNegative.json()) as { passed: boolean; labId: string })
      .passed,
    false,
  );
  await promisify(execFile)("docker", [
    "exec",
    "devops-academy-first-day",
    "sh",
    "-c",
    "cd /workspace/academy/handoff; printf 'NEXUS ready\\n' > active/status.txt; cp active/status.txt backup/status.txt; mv notes.txt archive/notes.txt; rm obsolete.txt",
  ]);
  const checkBoss = async () =>
    (
      await (
        await request("/boss", session.token, ORIGIN, {
          ...firstDay,
          reason: "same",
        })
      ).json()
    ).passed;
  assert.equal(await checkBoss(), false);
  await promisify(execFile)("docker", [
    "exec",
    "devops-academy-first-day",
    "sh",
    "-c",
    "mkdir -p handover/backup && cp legacy/active/server.conf handover && cp handover/server.conf handover/backup",
  ]);
  assert.equal(await checkBoss(), true);
  const firstDayPositive = await request(
    "/check",
    session.token,
    ORIGIN,
    firstDay,
  );
  assert.equal(firstDayPositive.status, 200);
  const firstDayEvidence = (await firstDayPositive.json()) as {
    passed: boolean;
    labId: string;
    source: string;
  };
  assert.equal(firstDayEvidence.passed, true);
  assert.equal(firstDayEvidence.labId, "first-day-files");
  assert.equal(firstDayEvidence.source, "personal-local-agent");
  assert.equal(
    (await request("/reset", session.token, ORIGIN, firstDay)).status,
    200,
  );
  const afterReset = await request("/check", session.token, ORIGIN, firstDay);
  assert.equal(afterReset.status, 200);
  assert.equal(
    ((await afterReset.json()) as { passed: boolean }).passed,
    false,
  );

  assert.equal(
    (await request("/stop", session.token, ORIGIN, firstDay)).status,
    200,
  );
  assert.equal(
    (await request("/check", session.token, ORIGIN, firstDay)).status,
    503,
  );

  const unavailable = await request("/check", session.token);
  // Refuse to run this destructive lab lifecycle test if a preexisting user's lab exists.
  assert.equal(
    unavailable.status,
    503,
    "HTTP integration requires no preexisting devops-academy-navigation lab",
  );
  const unavailableBody = (await unavailable.json()) as Record<string, unknown>;
  assert.equal(unavailableBody.status, "execution-error");
  assert.equal("passed" in unavailableBody, false);
  assert.equal((await request("/start", session.token)).status, 200);
  const terminal = new WebSocket(
    ORIGIN.replace("http:", "ws:") + "/terminal/navigation-files",
    ["academy", session.token],
    { origin: ORIGIN },
  );
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      terminal.terminate();
      reject(new Error("PTY timeout"));
    }, 10000);
    let output = "";
    terminal.on("error", reject);
    terminal.on("open", () => terminal.send("id -u; uname -m\n"));
    terminal.on("message", (chunk) => {
      output += chunk.toString();
      if (/1000\r?\naarch64|1000\r?\nx86_64/.test(output)) {
        clearTimeout(timeout);
        terminal.close();
        resolve();
      }
    });
  });
  const negative = await request("/check", session.token);
  assert.equal(negative.status, 200);
  const negativeBody = (await negative.json()) as {
    status: string;
    passed: boolean;
    feedback: string;
  };
  assert.equal(negativeBody.status, "checked");
  assert.equal(negativeBody.passed, false);
  assert.match(negativeBody.feedback, /Нет каталога/);
  assert.equal((await request("/stop", session.token)).status, 200);
  assert.equal((await request("/check", session.token)).status, 503);
} finally {
  await first.close();
}
const second = await launch();
try {
  for (let attempt = 1; attempt <= 5; attempt++) {
    assert.equal(
      (await request("/pair", "", ORIGIN, { code: "000000" })).status,
      attempt === 5 ? 429 : 403,
    );
  }
  assert.equal(
    (await request("/pair", "", ORIGIN, { code: second.code })).status,
    429,
    "Even the correct code must fail after lockout until local restart",
  );
} finally {
  await second.close();
}
console.log(
  "PASS real HTTP: auth, Origin/Host, one-time pairing, five-failure lockout, authenticated Docker health, negative check versus execution-error, lifecycle cleanup",
);
