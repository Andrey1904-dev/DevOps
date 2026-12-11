import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFileSync } from "node:fs";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
const exec = promisify(execFile);
const folder = fileURLToPath(
  new URL("../../../labs/compose/", import.meta.url),
);
const project = "devops-academy-release-publish";
const services = ["app", "proxy", "registry"];
let phases: string[] = [];
let baselineImage = "",
  releaseImage = "",
  releaseDigest = "",
  releaseTag = "";
export const publishedDigest = () => releaseDigest;
const docker = (args: string[]) =>
  exec("docker", args, { timeout: 90000, maxBuffer: 65536 });
async function owned() {
  for (const name of services) {
    const existing = await docker([
      "ps",
      "-aq",
      "--filter",
      "name=^/" + project + "-" + name + "-1$",
    ]);
    if (!existing.stdout.trim()) continue;
    const r = await docker([
      "inspect",
      "--format",
      '{{index .Config.Labels "devops-academy.lab"}}',
      project + "-" + name + "-1",
    ]);
    if (r.stdout.trim() !== "release-publish")
      throw Error("Имя занято чужим контейнером");
  }
  const networks = await docker([
    "network",
    "ls",
    "-q",
    "--filter",
    "name=^" + project + "_lab$",
  ]);
  if (networks.stdout.trim()) {
    const r = await docker([
      "network",
      "inspect",
      "--format",
      '{{index .Labels "devops-academy.lab"}}',
      project + "_lab",
    ]);
    if (r.stdout.trim() !== "release-publish") throw Error("Чужая сеть");
  }
}
function compose(
  args: string[],
  expires: number,
  release = "v1",
  image = "devops-academy-compose:1",
) {
  return exec(
    "docker",
    ["compose", "-f", folder + "compose.yaml", "-p", project, ...args],
    {
      env: {
        ...process.env,
        REGISTRY_IMAGE: readFileSync(
          folder + "registry-image.txt",
          "utf8",
        ).trim(),
        LAB_ID: "release-publish",
        LAB_EXPIRES: String(expires),
        RELEASE: release,
        APP_IMAGE: image,
      },
      timeout: 90000,
      maxBuffer: 65536,
    },
  );
}
function fail(text: string): never {
  throw { code: 1, stdout: "ACADEMY_CHECK_FAILED: " + text, stderr: "" };
}
export async function publishLab(
  action: "start" | "stop" | "reset" | "deploy" | "check",
  expires: number,
): Promise<string> {
  if (action === "start") {
    for (const name of services) {
      const r = await docker([
        "ps",
        "-aq",
        "--filter",
        "name=^/" + project + "-" + name + "-1$",
      ]);
      if (r.stdout.trim()) throw Error("Экзамен уже создан");
    }
    const n = await docker([
      "network",
      "ls",
      "-q",
      "--filter",
      "name=^" + project + "_lab$",
    ]);
    if (n.stdout.trim()) throw Error("Сеть уже существует");
    phases = [];
    baselineImage = "";
    releaseImage = "";
    releaseDigest = "";
    releaseTag = "";
    try {
      await compose(["up", "-d", "--wait", "--wait-timeout", "60"], expires);
    } catch (e) {
      try {
        await owned();
        await compose(["down"], expires);
      } catch {
        /* preserve unexpected ownership */
      }
      throw e;
    }
    baselineImage = (
      await docker(["inspect", "--format", "{{.Image}}", project + "-app-1"])
    ).stdout.trim();
    return "Создана лаборатория публикации. Подтверди исходную v1, затем опубликуй v2.";
  }
  await owned();
  if (action === "stop" || action === "reset") {
    await compose(["down"], expires);
    if (releaseTag && releaseImage) {
      const current = (
        await docker(["image", "inspect", "--format", "{{.Id}}", releaseTag])
      ).stdout.trim();
      if (current === releaseImage) await docker(["image", "rm", releaseTag]);
    }
    phases = [];
    releaseTag = "";
    releaseImage = "";
    releaseDigest = "";
    return action === "reset" ? publishLab("start", expires) : "stopped";
  }
  if (action === "deploy") {
    const raw = await docker([
      "exec",
      project + "-proxy-1",
      "cat",
      "/tmp/release.json",
    ]);
    const plan = JSON.parse(raw.stdout);
    if (!plan || !["v1", "v2"].includes(plan.release))
      throw Error("Неверный план release.json");
    if (!baselineImage || !phases.length)
      throw Error(
        "Подтверди исходную v1. После перезапуска агента нужен сброс лаборатории",
      );
    let image = baselineImage;
    if (plan.release === "v2") {
      if (
        Object.keys(plan).sort().join(",") !== "digest,release" ||
        !/^sha256:[0-9a-f]{64}$/.test(plan.digest)
      )
        throw Error("Для v2 нужны release и опубликованный digest");
      if (phases.at(-1) !== "v1") throw Error("Сначала подтверди v1");
      if (releaseDigest && releaseDigest !== plan.digest)
        throw Error(
          "В текущей попытке уже выбран другой digest. Сбрось стенд для нового артефакта",
        );
      if (!releaseImage) {
        releaseTag = "devops-academy-release:" + randomUUID();
        // Stream the archive from the immutable verifier directly. Never load a
        // learner-writable /tmp file into the host Docker image store.
        const archive = await exec(
          "docker",
          [
            "exec",
            project + "-proxy-1",
            "python3",
            "/opt/academy/publish-release.py",
            "pull",
            plan.digest,
            releaseTag,
          ],
          { encoding: "buffer", maxBuffer: 20 * 1024 * 1024, timeout: 30000 },
        );
        const directory = await mkdtemp(join(tmpdir(), "academy-release-"));
        try {
          const path = join(directory, "image.tar");
          await writeFile(path, archive.stdout);
          await docker(["load", "-i", path]);
        } finally {
          await rm(directory, { recursive: true, force: true });
        }
        releaseImage = (
          await docker(["image", "inspect", "--format", "{{.Id}}", releaseTag])
        ).stdout.trim();
        releaseDigest = plan.digest;
      }
      image = releaseTag;
    } else {
      if (Object.keys(plan).join(",") !== "release" || !phases.includes("v2"))
        throw Error(
          "Откат v1 допустим после подтверждённой v2, план содержит только release",
        );
    }
    await compose(
      [
        "up",
        "-d",
        "--no-deps",
        "--wait",
        "--wait-timeout",
        "60",
        "--force-recreate",
        "app",
      ],
      expires,
      plan.release,
      image,
    );
    return "Контейнер приложения пересоздан. Проверь proxy, при необходимости перечитай его конфигурацию.";
  }
  let response: string;
  try {
    response = (
      await docker([
        "exec",
        project + "-proxy-1",
        "curl",
        "-fsS",
        "http://127.0.0.1:8081/health",
      ])
    ).stdout.trim();
  } catch (e) {
    if ([7, 22, 28].includes((e as { code: number }).code))
      fail("Proxy пока не возвращает успешный ответ приложения");
    throw e;
  }
  const actual = (
    await docker(["inspect", "--format", "{{.Image}}", project + "-app-1"])
  ).stdout.trim();
  if (response === "v1" && actual !== baselineImage)
    fail("Ответ v1 не от исходного образа");
  else if (response === "v2" && (!releaseDigest || actual !== releaseImage))
    fail("v2 не соответствует опубликованному образу");
  else if (!["v1", "v2"].includes(response)) fail("Неверный ответ приложения");
  if (!phases.length && response === "v1") phases.push("v1");
  else if (phases.at(-1) !== response) phases.push(response);
  if (phases.slice(-3).join(",") !== "v1,v2,v1")
    fail(
      "Подтверждён этап " +
        response +
        ". Выполни управляемый выпуск v2, затем откат v1.",
    );
  return (
    "Подтверждены публикация " +
    releaseDigest +
    ", HTTP v2 от загруженного образа и возврат исходного образа v1."
  );
}
