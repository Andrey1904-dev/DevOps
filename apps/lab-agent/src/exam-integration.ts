import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createArgs } from "./security.ts";
import {
  deriveProgress,
  type LearningEvent,
} from "../../../packages/domain/src/index.ts";

const name = "academy-exam-" + randomUUID();
const docker = (...args: string[]) =>
  execFileSync("docker", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
const shell = (cmd: string) => docker("exec", name, "sh", "-ec", cmd);
const check = () => docker("exec", name, "/opt/academy/exam-check.sh");
const rejects = () =>
  assert.throws(check, {
    status: 1,
    stdout: /^ACADEMY_CHECK_FAILED: Критерии экзамена не выполнены\.\n$/,
  });
const args = createArgs(Date.now() + 60_000, "linux-final-exam").map((x) =>
  x === "devops-academy-linux-final-exam" ? name : x,
);
docker(...args);
try {
  docker("exec", name, "/opt/academy/ready.sh");
  const events: LearningEvent[] = [];
  for (const variant of ["garage", "dispatch"]) {
    rejects();
    shell(
      'mkdir release; src=$(find incoming -name service.conf); cp "$src" release/service.conf; cp "$src" backup.conf; chmod 750 release; chmod 640 release/service.conf; grep " ERROR " shift.log >release/errors.log',
    );
    assert.match(check(), new RegExp(variant));
    events.push({
      id: randomUUID(),
      type: "lab-checked",
      assessmentId: "linux-final-exam",
      lessonId: "linux-final-exam",
      lessonVersion: "1.0.0",
      variantId: variant,
      correct: true,
      usedAI: false,
      hintLevel: 0,
      occurredAt: new Date().toISOString(),
    });
    shell("rm backup.conf; ln release/service.conf backup.conf");
    rejects();
    shell("rm backup.conf; ln -s release/service.conf backup.conf");
    rejects();
    shell(
      "rm backup.conf; cp release/service.conf backup.conf; chmod 777 release",
    );
    rejects();
    shell("chmod 750 release; echo extra >>release/errors.log");
    rejects();
    docker("exec", name, "/opt/academy/reset.sh");
  }
  const progress = deriveProgress(events);
  assert.equal(progress.xp, 150);
  assert.deepEqual(progress.practicalLessonIds, ["linux-final-exam"]);
  console.log(
    "PASS Linux exam: ARM-compatible isolated workspace, two variants, evidence/XP once, output integrity and access modes",
  );
} finally {
  docker("rm", "-f", name);
}
