import { execFileSync as exec } from "node:child_process";
import { mkdtemp, readFile, writeFile, rm, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const temp = await mkdtemp(join(tmpdir(), "academy-portfolio-test-"));
const project = join(temp, "learner");
const node = process.execPath;
let receipt;
const run = (script, args) =>
  exec(node, [script, ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 180000,
  });
try {
  run("scripts/portfolio/workspace.mjs", ["create", project]);
  assert.throws(() =>
    run("scripts/portfolio/workspace.mjs", ["create", project]),
  );
  assert.equal(
    (await readFile(join(project, "app.py"), "utf8")).includes("HTTPServer"),
    true,
  );
  await assert.rejects(access(join(project, "Dockerfile")));
  exec("git", ["init", "-b", "main", project]);
  exec("git", ["-C", project, "config", "user.name", "NEXUS Learner"]);
  exec("git", [
    "-C",
    project,
    "config",
    "user.email",
    "learner@academy.invalid",
  ]);
  exec("git", ["-C", project, "add", "."]);
  exec("git", ["-C", project, "commit", "-m", "Initial student source"]);
  await writeFile(
    join(project, "tests.py"),
    "import app\nassert app.release() == 'v1'\n",
  );
  await writeFile(
    join(project, "Dockerfile"),
    'FROM devops-academy-compose:1\nWORKDIR /app\nCOPY app.py /app/app.py\nCMD ["python3","app.py"]\n',
  );
  await writeFile(
    join(project, "ci.json"),
    JSON.stringify({ test: ["python3", "tests.py"], build: "Dockerfile" }),
  );
  exec("git", ["-C", project, "add", "."]);
  exec("git", ["-C", project, "commit", "-m", "Define student CI"]);
  const result = run("scripts/portfolio/check-build.mjs", [project]);
  receipt = JSON.parse(result);
  run("scripts/portfolio/verify-run.mjs", [project, receipt.runId]);
  exec("docker", ["tag", "devops-academy-compose:1", receipt.image]);
  assert.throws(
    () => run("scripts/portfolio/verify-run.mjs", [project, receipt.runId]),
    /подменён/,
  );
  exec("docker", ["tag", receipt.imageId, receipt.image]);
  assert(result.includes('"mutation": "rejected"'));
  assert(result.includes('"projectCredit": false'));
  await writeFile(join(project, "tests.py"), 'print("always green")\n');
  assert.throws(
    () => run("scripts/portfolio/verify-run.mjs", [project, receipt.runId]),
    /другому состоянию/,
  );
  exec("git", ["-C", project, "add", "."]);
  exec("git", ["-C", project, "commit", "-m", "Broken test candidate"]);
  assert.throws(
    () => run("scripts/portfolio/check-build.mjs", [project]),
    /Тесты пропустили/,
  );

  run("scripts/portfolio/workspace.mjs", [
    "export",
    project,
    join(temp, "export"),
  ]);
  await access(join(temp, "export", "history.bundle"));
  await assert.rejects(access(join(temp, "export", ".git")));
  assert.equal(
    await readFile(join(temp, "export", "app.py"), "utf8"),
    await readFile(join(project, "app.py"), "utf8"),
  );
  console.log(
    "PASS portfolio starter preservation, own Git history, real isolated tests/build, mutant rejection, export without hooks",
  );
} finally {
  if (receipt) {
    exec("docker", ["image", "rm", receipt.image]);
    await rm(".local/portfolio-runs/" + receipt.runId + ".json", {
      force: true,
    });
  }
  await rm(temp, { recursive: true, force: true });
}
