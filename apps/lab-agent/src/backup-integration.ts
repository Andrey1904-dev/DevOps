import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createArgs, getLab } from "./security.ts";
const labId = "backup-recovery",
  lab = getLab(labId);
for (const [variant, ticket, good, revision] of [
  ["depot", "DEPOT-41", "08-15", "104"],
  ["garage", "GARAGE-63", "17-10", "209"],
]) {
  const name = "academy-admin-test-" + randomUUID();
  const args = createArgs(Date.now() + 60000, labId).map((a) =>
    a === lab.container ? name : a,
  );
  args.splice(
    args.indexOf(lab.image),
    0,
    "--env",
    "ACADEMY_EXAM_VARIANT=" + variant,
  );
  const docker = (...args: string[]) =>
    execFileSync("docker", args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  docker(...args);
  try {
    const check = () => docker("exec", name, "/opt/academy/sysadmin-check.sh");
    const cmd = (command: string) => docker("exec", name, "sh", "-ec", command);
    docker("exec", name, "/opt/academy/ready.sh");
    assert.throws(check, { status: 1, stdout: /^ACADEMY_CHECK_FAILED:/ });
    cmd(
      `mkdir recovery && cp snapshots/${good}.conf recovery/catalog.conf && chmod 750 recovery && chmod 640 recovery/catalog.conf && /opt/academy/sysadmin-check.sh --probe recovery/catalog.conf > recovery/probe.txt && printf 'ticket=%s\\ncause=invalid_revision\\nsnapshot=%s.conf\\nrevision=%s\\n' ${ticket} ${good} ${revision} > recovery/handoff.txt`,
    );
    assert.equal(check().trim(), "Экзамен пройден · " + variant);
    cmd("chmod 644 recovery/catalog.conf");
    assert.throws(check, { status: 1, stdout: /^ACADEMY_CHECK_FAILED:/ });
    cmd("chmod 640 recovery/catalog.conf && echo extra >> service.log");
    assert.throws(check, { status: 1, stdout: /^ACADEMY_CHECK_FAILED:/ });
    console.log("PASS sysadmin exam", variant);
  } finally {
    docker("rm", "-f", name);
  }
}
