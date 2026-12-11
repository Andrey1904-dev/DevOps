import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { ORIGIN } from "./security.ts";

const container = "devops-academy-site-recovery";
const docker = (...args: string[]) => execFileSync("docker", args, { encoding: "utf8" });
assert.equal(docker("ps", "-aq", "--filter", `name=^/${container}$`).trim(), "", "Existing learner lab must not be changed");
const launch = async () => {
  const child = spawn(process.execPath, ["--import", "tsx", "apps/lab-agent/src/server.ts"], { stdio: ["ignore", "pipe", "pipe"] });
  const code = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Agent startup timeout")), 15000);
    child.stdout.on("data", (part) => { const match = String(part).match(/сопряжения \(5 минут\): (\d{6})/); if (match) { clearTimeout(timer); resolve(match[1]); } });
    child.once("exit", () => { clearTimeout(timer); reject(Error("Agent exited before pairing")); });
  });
  return { child, code, close: async () => { const ended = once(child, "exit"); child.kill("SIGTERM"); await ended; } };
};
const call = async (path: string, token: string, data: object = {}) => {
  const response = await fetch(ORIGIN + path, { method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN, "X-Academy-Session": token }, body: JSON.stringify({ labId: "site-recovery", ...data }) });
  return { status: response.status, data: await response.json() as { passed?: boolean; token?: string; reset?: boolean; labId?: string; status?: string } };
};
const pair = async (code: string) => {
  const result = await call("/pair", "", { code });
  assert.equal(result.status, 200);
  assert.equal(result.data.token?.length, 64);
  return result.data.token!;
};
let agent = await launch();
let token: string;
try {
  token = await pair(agent.code);
  assert.equal((await call("/start", token)).status, 200);
  const before = await call("/check", token);
  assert.equal(before.status, 200);
  assert.equal(before.data.passed, false);
  docker("exec", container, "sh", "-c", "printf 'NEXUS ready coast\\n' > fake-health.txt; printf 'мой разбор\\n' > notes.txt");
  assert.equal((await call("/check", token)).data.passed, false);
  docker("exec", container, "sh", "-c", "printf 'mode=run\\n' > service.conf");
  let passed = false;
  for (let i = 0; i < 80; i++) {
    const check = await call("/check", token);
    assert.equal(check.status, 200);
    if (check.data.passed) { passed = true; break; }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.equal(passed, true, "Real HTTP service should recover");
  await agent.close();
  assert.equal(docker("ps", "-q", "--filter", `name=^/${container}$`).trim().length > 0, true, "Agent interruption must preserve lab");
  agent = await launch();
  token = await pair(agent.code);
  assert.equal((await call("/check", token)).data.passed, true, "Recovered agent must find checkpoint");
  const reset = await call("/reset", token);
  assert.equal(reset.status, 200);
  assert.equal(reset.data.reset, true);
  assert.equal(docker("exec", container, "cat", "notes.txt"), "мой разбор\n");
  assert.equal((await call("/check", token)).data.passed, false);
  assert.equal((await call("/stop", token)).status, 200);
  console.log("PASS agent HTTP: initial failure, fake rejection, live recovery, interruption, resume, reset with notes, failure after reset");
} finally {
  try { await agent.close(); } catch { /* agent may already be stopped */ }
  const id = docker("ps", "-aq", "--filter", `name=^/${container}$`).trim();
  if (id && docker("inspect", "--format", '{{index .Config.Labels "devops-academy.lab"}}', container).trim() === "site-recovery") docker("rm", "-f", container);
}
