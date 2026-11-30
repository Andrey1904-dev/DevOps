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

const secondLabName = `devops-academy-firstday-integration-${process.pid}`;
const secondLabArgs = createArgs(
  Date.now() + 30 * 60_000,
  "first-day-files",
).map((arg) => (arg === "devops-academy-first-day" ? secondLabName : arg));
try {
  await docker(secondLabArgs);
  await docker(["exec", secondLabName, "/opt/academy/ready.sh"]);
  const check = () => docker(["exec", secondLabName, "/opt/academy/check.sh"]);
  const shell = (command: string) =>
    docker(["exec", secondLabName, "sh", "-c", command]);
  const base = "/workspace/academy/handoff";
  assert.equal(
    (await docker(["exec", secondLabName, "cat", `${base}/notes.txt`])).stdout,
    "Shift handover: storage checked.\n",
  );
  await assert.rejects(check, "First-day baseline must fail");
  await shell(
    `cd ${base}; printf 'wrong\\n' > active/status.txt; cp active/status.txt backup/status.txt; mv notes.txt archive/notes.txt; rm obsolete.txt`,
  );
  await assert.rejects(
    check,
    "Wrong status must fail despite other correct files",
  );
  await shell(`printf 'NEXUS ready\\n' > ${base}/active/status.txt`);
  await assert.rejects(check, "Stale backup must fail");
  await shell(`cp ${base}/active/status.txt ${base}/backup/status.txt`);
  await check();
  await shell(
    `rm ${base}/backup/status.txt; ln ${base}/active/status.txt ${base}/backup/status.txt`,
  );
  await assert.rejects(check, "Hardlink is not an independent backup copy");
  await shell(
    `rm ${base}/backup/status.txt; ln -s ../active/status.txt ${base}/backup/status.txt`,
  );
  await assert.rejects(
    check,
    "Symlink must not count as independent backup file",
  );
  await shell(
    `rm ${base}/backup/status.txt; cp ${base}/active/status.txt ${base}/backup/status.txt; printf 'changed\\n' > ${base}/keep.txt`,
  );
  await assert.rejects(check, "Damaged retained content must fail");
  await docker(["exec", secondLabName, "/opt/academy/reset.sh"]);
  await assert.rejects(check, "Reset returns to initial failing state");
  assert.equal(
    (await docker(["exec", secondLabName, "cat", `${base}/keep.txt`])).stdout,
    "Keep this handoff index.\n",
  );
  // Alternative final-state path: absolute paths, echo, and copy+remove instead of mv.
  await shell(
    `echo 'NEXUS ready' > ${base}/active/status.txt; cp -T ${base}/active/status.txt ${base}/backup/status.txt; cp ${base}/notes.txt ${base}/archive/notes.txt; rm ${base}/notes.txt; rm ${base}/obsolete.txt`,
  );
  await check();
  const inspect = JSON.parse(
    (await docker(["inspect", secondLabName])).stdout,
  )[0];
  assert.equal(inspect.HostConfig.NetworkMode, "none");
  assert.equal(inspect.HostConfig.Privileged, false);
  assert.equal(inspect.HostConfig.ReadonlyRootfs, true);
  assert.equal(inspect.HostConfig.Memory, 128 * 1024 * 1024);
  assert.equal(inspect.HostConfig.PidsLimit, 32);
  assert.equal(inspect.HostConfig.NanoCpus, 500_000_000);
  assert.equal(inspect.Mounts.length, 0);
  assert.equal(inspect.Config.User, "1000:1000");
  console.log(
    "PASS first-day-files real Docker: baseline, wrong content, stale backup, correct, symlink rejection, retained content damage, reset, alternative commands, resource isolation",
  );
} finally {
  await docker(["rm", "-f", secondLabName]).catch(() => undefined);
}
