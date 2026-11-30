/** Explicit real-Docker check; not part of browser/unit CI without a Docker daemon. */
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import assert from "node:assert/strict";
import { CONTAINER, createArgs } from "./security.ts";
const run = promisify(execFile);
const name = `devops-academy-integration-${process.pid}`;
const docker = (args: string[]) =>
  run("docker", args, { timeout: 30_000, maxBuffer: 65536 });
const args = createArgs().map((arg) => (arg === CONTAINER ? name : arg));
try {
  await docker(args);
  const check = () => docker(["exec", name, "/opt/academy/check.sh"]);
  await assert.rejects(check, "Initial empty state must fail");
  await docker([
    "exec",
    name,
    "sh",
    "-c",
    "mkdir reports; printf 'wrong\\n' > reports/status.txt",
  ]);
  await assert.rejects(check, "Wrong content must fail");
  await docker([
    "exec",
    name,
    "sh",
    "-c",
    "printf 'NEXUS ready\\n' > reports/status.txt",
  ]);
  await check();
  await docker(["exec", name, "/opt/academy/reset.sh"]);
  await assert.rejects(check, "Reset must restore failing state");
  await docker([
    "exec",
    name,
    "sh",
    "-c",
    "install -d reports; echo 'NEXUS ready' > reports/status.txt",
  ]);
  await check();
  const inspect = JSON.parse((await docker(["inspect", name])).stdout)[0];
  assert.equal(inspect.HostConfig.Privileged, false);
  assert.equal(inspect.HostConfig.NetworkMode, "none");
  assert.equal(inspect.HostConfig.ReadonlyRootfs, true);
  assert.equal(inspect.HostConfig.Memory, 128 * 1024 * 1024);
  assert.equal(inspect.Config.User, "1000:1000");
  assert.equal(inspect.Mounts.length, 0); // no bind mounts or persistent volumes
  assert.match(inspect.HostConfig.Tmpfs["/workspace"], /size=16777216/);
  assert.match(inspect.HostConfig.Tmpfs["/workspace"], /noexec/);
  console.log(
    "PASS real Docker: initial failure, wrong solution, correct solution, reset, alternative solution, isolation flags",
  );
} finally {
  await docker(["rm", "-f", name]).catch(() => undefined);
}
