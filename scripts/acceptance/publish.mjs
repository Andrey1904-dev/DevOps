import { spawn, execFileSync as exec } from "node:child_process";
import { once } from "node:events";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const base = process.env.ACADEMY_BASE_URL || "http://127.0.0.1:4174";
const proxy = "devops-academy-release-publish-proxy-1";
const agent = spawn(
  process.execPath,
  ["--import", "tsx", "apps/lab-agent/src/server.ts"],
  { stdio: ["ignore", "pipe", "pipe"] },
);
const browser = await chromium.launch();
const waitFor = async (fn) => {
  let error;
  for (let i = 0; i < 100; i++) {
    try {
      return await fn();
    } catch (e) {
      error = e;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  throw error;
};
try {
  const code = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Agent timeout")), 15000);
    agent.once("exit", () => {
      clearTimeout(timer);
      reject(
        Error("Agent startup failed; stop an existing agent before this test"),
      );
    });
    agent.stdout.on("data", (chunk) => {
      const match = chunk.toString().match(/минут\): (\d+)/);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
  });
  const page = await browser.newPage();
  await page.goto(base + "/labs");
  const [lab] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("button", { name: "Открыть терминал и задание" }).click(),
  ]);
  await lab.locator("#code").fill(code);
  await lab.locator("#pair").click();
  await lab.locator("#lab").selectOption("release-publish");
  async function act(action) {
    const response = lab.waitForResponse(
      (r) => r.url().endsWith("/" + action),
      { timeout: 100000 },
    );
    await lab.locator("[data-action=" + action + "]").click();
    const r = await response;
    const result = await r.json();
    assert(r.ok(), JSON.stringify(result));
    return result;
  }
  await act("start");
  assert.equal((await act("check")).passed, false);
  let received = false;
  lab.on("websocket", (socket) =>
    socket.on("framereceived", () => {
      received = true;
    }),
  );
  await lab.locator("#connect").click();
  const terminal = lab.locator(".xterm-helper-textarea");
  await terminal.waitFor();
  await waitFor(() => assert(received, "Terminal has no output"));
  await terminal.pressSequentially(
    "python3 /opt/academy/publish-release.py publish v2",
  );
  await terminal.press("Enter");
  const plan = await waitFor(() =>
    JSON.parse(
      exec("docker", ["exec", proxy, "cat", "/tmp/release.json"], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }),
    ),
  );
  assert.match(plan.digest, /^sha256:[0-9a-f]{64}$/);
  await act("deploy");
  await terminal.pressSequentially(
    "nginx -s reload -c /opt/academy/nginx.conf",
  );
  await terminal.press("Enter");
  const updated = await waitFor(async () => {
    const r = await act("check");
    assert(r.feedback.includes("Подтверждён этап v2"));
    return r;
  });
  assert.equal(updated.passed, false);
  await terminal.pressSequentially(
    "printf '%s\\n' '{\"release\":\"v1\"}' > /tmp/release.json",
  );
  await terminal.press("Enter");
  await waitFor(() => {
    const p = JSON.parse(
      exec("docker", ["exec", proxy, "cat", "/tmp/release.json"], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }),
    );
    assert.deepEqual(p, { release: "v1" });
    return p;
  });
  await act("deploy");
  await terminal.pressSequentially(
    "nginx -s reload -c /opt/academy/nginx.conf",
  );
  await terminal.press("Enter");
  const final = await waitFor(async () => {
    const r = await act("check");
    assert.equal(r.passed, true);
    return r;
  });
  assert.equal(final.variantId, plan.digest);
  // Repeated successful checks may add attempts, never additional XP.
  await act("check");
  await page.getByText("Практика зачтена", { exact: true }).waitFor();
  await page.goto(base + "/");
  await page.getByText("40 / 100 XP", { exact: true }).waitFor();
  await page.reload();
  await page.getByText("40 / 100 XP", { exact: true }).waitFor();
  console.log(
    "PASS real browser + xterm publication, negative no rollback, digest evidence, autograding and idempotent 40 XP",
  );
} finally {
  await browser.close();
  if (agent.exitCode === null) {
    const done = once(agent, "exit");
    agent.kill("SIGTERM");
    await done;
  }
}
