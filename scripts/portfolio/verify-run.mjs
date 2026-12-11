import { readFile } from "node:fs/promises";
import { execFileSync as exec } from "node:child_process";
import { resolve, join } from "node:path";
const source = resolve(
  process.argv[2] || ".local/portfolio/nexus-production-release",
);
const id = process.argv[3];
if (!/^[0-9a-f-]{36}$/.test(id || "")) throw Error("Нужен run ID");
const root = resolve(new URL("../..", import.meta.url).pathname);
const receipt = JSON.parse(
  await readFile(join(root, ".local/portfolio-runs", id + ".json"), "utf8"),
);
const git = (args) =>
  exec(
    "git",
    [
      "-c",
      "core.hooksPath=/dev/null",
      "-c",
      "core.fsmonitor=false",
      "-C",
      source,
      ...args,
    ],
    { encoding: "utf8" },
  ).trim();
if (
  receipt.commit !== git(["rev-parse", "HEAD"]) ||
  git(["status", "--porcelain"])
)
  throw Error("Квитанция относится к другому состоянию проекта");
const image = JSON.parse(
  exec("docker", ["image", "inspect", receipt.image], { encoding: "utf8" }),
)[0];
if (
  image.Id !== receipt.imageId ||
  image.Config.Labels["devops-academy.ci-run"] !== id ||
  image.Config.Labels["devops-academy.commit"] !== receipt.commit
)
  throw Error("Образ устарел или подменён");
if (
  receipt.publication !== "pending" ||
  receipt.tests !== "passed" ||
  receipt.mutation !== "rejected"
)
  throw Error("Неподдерживаемая квитанция");
console.log(
  JSON.stringify({
    runId: id,
    commit: receipt.commit,
    imageId: image.Id,
    publication: "pending",
    projectCredit: false,
  }),
);
