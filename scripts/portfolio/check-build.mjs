// Development check/build runner. Publication and project credit are intentionally gated.
import { execFileSync as exec } from "node:child_process";
import {
  chmod,
  mkdtemp,
  readFile,
  writeFile,
  lstat,
  rm,
  mkdir,
  rename,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { randomUUID, createHash } from "node:crypto";
const source = resolve(
  process.argv[2] || ".local/portfolio/nexus-production-release",
);
const runId = randomUUID(),
  container = "academy-portfolio-ci-" + runId,
  image = "devops-academy-portfolio-ci:" + runId;
const directory = await mkdtemp(join(tmpdir(), "academy-portfolio-ci-"));
let created = false,
  built = false,
  preserved = false;
const root = resolve(new URL("../..", import.meta.url).pathname);
const runs = join(root, ".local/portfolio-runs");
const docker = (args, options = {}) =>
  exec("docker", args, {
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
    timeout: 120000,
    maxBuffer: 4 * 1024 * 1024,
    ...options,
  });
try {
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
  const commit = git(["rev-parse", "HEAD"]);
  if (git(["status", "--porcelain"]))
    throw Error(
      "CI требует чистое рабочее дерево. Зафиксируй свои файлы перед запуском.",
    );
  if (Number(git(["rev-list", "--count", "HEAD"])) < 2)
    throw Error("Нужны исходный и инфраструктурный коммиты");
  const files = ["app.py", "tests.py", "Dockerfile", "ci.json"];
  for (const name of files) {
    const path = join(source, name),
      info = await lstat(path);
    if (!info.isFile() || info.isSymbolicLink() || info.size > 1024 * 1024)
      throw Error("Нужен обычный файл " + name);
    const committed = exec("git", ["-C", source, "show", commit + ":" + name]);
    await writeFile(join(directory, name), committed);
  }
  // COPY uses root ownership. Keep the temporary directory private while making
  // the copied application readable by the runtime UID even under umask 077.
  await chmod(join(directory, "app.py"), 0o644);
  const ci = JSON.parse(await readFile(join(directory, "ci.json"), "utf8"));
  if (
    !Array.isArray(ci.test) ||
    ci.test[0] !== "python3" ||
    ci.test.length > 16 ||
    ci.test.some((v) => typeof v !== "string" || v.length > 300) ||
    ci.build !== "Dockerfile"
  )
    throw Error(
      "ci.json: test — массив аргументов python3, build — Dockerfile",
    );
  const dockerfile = await readFile(join(directory, "Dockerfile"), "utf8");
  // Build only against the known local educational base, with no external context.
  if (
    /^#\s*(syntax|escape)=/im.test(dockerfile) ||
    /--from(?:=|\s)/i.test(dockerfile)
  )
    throw Error("Внешние frontend и COPY --from в этом профиле не разрешены");
  const lines = dockerfile
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  if (
    lines.filter((l) => /^FROM\s/i.test(l)).length !== 1 ||
    !/^FROM devops-academy-compose:1$/i.test(lines[0])
  )
    throw Error(
      "Учебная сборка требует единственный FROM devops-academy-compose:1",
    );
  for (const line of lines) {
    if (
      !/^(FROM|COPY|WORKDIR|USER|ENV|CMD|ENTRYPOINT|EXPOSE|LABEL)\s/i.test(line)
    )
      throw Error(
        "В текущем безопасном профиле сборки директива не разрешена: " +
          line.split(" ")[0],
      );
  }
  const archive = exec("tar", ["-cf", "-", "app.py", "tests.py"], {
    cwd: directory,
  });
  docker([
    "run",
    "-d",
    "--name",
    container,
    "--network",
    "none",
    "--read-only",
    "--cap-drop",
    "ALL",
    "--security-opt",
    "no-new-privileges",
    "--user",
    "1000:1000",
    "--memory",
    "128m",
    "--pids-limit",
    "32",
    "--tmpfs",
    "/workspace:rw,noexec,nosuid,size=16777216,uid=1000,gid=1000",
    "devops-academy-first-day:1",
  ]);
  created = true;
  docker(["exec", container, "/opt/academy/ready.sh"]);
  docker(["exec", "-i", container, "tar", "-xf", "-", "-C", "/workspace"], {
    input: archive,
  });
  docker(["exec", "--workdir", "/workspace", container, ...ci.test]);
  const original = await readFile(join(directory, "app.py"), "utf8");
  const mutant = original.replace(
    "return os.environ.get('RELEASE', 'v1')",
    "return 'broken'",
  );
  if (mutant === original)
    throw Error(
      "Исходный сервис изменён: mutation-проверка требует предоставленную функцию release",
    );
  docker(["exec", "-i", container, "sh", "-c", "cat > /workspace/app.py"], {
    input: mutant,
  });
  let rejected = false;
  try {
    docker(["exec", "--workdir", "/workspace", container, ...ci.test]);
  } catch (e) {
    if (e.status === 1) rejected = true;
    else throw e;
  }
  if (!rejected)
    throw Error("Тесты пропустили сломанный сервис. Сборка заблокирована");
  if (git(["rev-parse", "HEAD"]) !== commit || git(["status", "--porcelain"]))
    throw Error("Репозиторий изменился во время CI. Повтори запуск");
  docker([
    "build",
    "--network",
    "none",
    "--pull=false",
    "--label",
    "devops-academy.ci-run=" + runId,
    "--label",
    "devops-academy.commit=" + commit,
    "--tag",
    image,
    directory,
  ]);
  built = true;
  const imageId = docker([
    "image",
    "inspect",
    "--format",
    "{{.Id}}",
    image,
  ]).trim();
  const digest = createHash("sha256");
  for (const name of files)
    digest.update(name).update(await readFile(join(directory, name)));
  const receipt = {
    version: 1,
    runId,
    commit,
    sourceHash: digest.digest("hex"),
    image,
    imageId,
    testCommand: ci.test,
    tests: "passed",
    mutation: "rejected",
    publication: "pending",
    projectCredit: false,
  };
  await mkdir(runs, { recursive: true });
  const path = join(runs, runId + ".json");
  await writeFile(path + ".tmp", JSON.stringify(receipt, null, 2), {
    mode: 0o600,
    flag: "wx",
  });
  await rename(path + ".tmp", path);
  preserved = true;
  console.log(JSON.stringify(receipt, null, 2));
} finally {
  if (created) docker(["rm", "-f", container]);
  if (built && !preserved) docker(["image", "rm", image]);
  await rm(directory, { recursive: true, force: true });
}
