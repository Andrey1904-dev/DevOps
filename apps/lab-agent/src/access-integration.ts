import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createArgs, getLab } from "./security.ts";
for (const [id, checker, task] of [
  [
    "process-stall",
    "process-check",
    'pid=$(pgrep -f "^/bin/sh /opt/academy/nexus-worker.sh$"); status=$(ps -o state= -p "$pid" | tr -d " "); test "$status" = T && printf "%s %s\\n" "$pid" "$status" > diagnosis.txt && kill -CONT "$pid"',
  ],
  [
    "log-failure",
    "log-check",
    "printf 'source_unreadable source.txt\\n' > diagnosis.txt && cp incoming.txt source.txt && /opt/academy/export-job.sh",
  ],
  ["identity-report", "identity", "{ id -u; id -g; id -Gn; } > identity.txt"],
  [
    "shift-access",
    "access",
    "mkdir shift && printf 'NEXUS online\\n' > shift/report.txt && chmod 750 shift && chmod 640 shift/report.txt",
  ],
] as const) {
  const lab = getLab(id);
  const name = "academy-test-" + randomUUID();
  const args = createArgs(Date.now() + 60000, id).map((arg) =>
    arg === lab.container ? name : arg,
  );
  const docker = (...args: string[]) =>
    execFileSync("docker", args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  docker(...args);
  try {
    const check = () => docker("exec", name, "/opt/academy/" + checker + ".sh");
    docker("exec", name, "/opt/academy/ready.sh");
    assert.throws(check, { status: 1, stdout: /^ACADEMY_CHECK_FAILED:/ });
    docker("exec", name, "sh", "-c", task);
    check();
    docker(
      "exec",
      name,
      "sh",
      "-c",
      id === "process-stall" || id === "log-failure"
        ? "echo wrong > diagnosis.txt"
        : id === "shift-access"
          ? "chmod 777 shift/report.txt"
          : "echo extra >> identity.txt",
    );
    assert.throws(check, { status: 1, stdout: /^ACADEMY_CHECK_FAILED:/ });
    console.log("PASS", id);
  } finally {
    docker("rm", "-f", name);
  }
}
