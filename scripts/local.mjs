import {readFileSync} from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { platform, arch, totalmem } from "node:os";
const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
// npm supplies the CLI path to package scripts. Execute it with this Node
// on Windows too, without passing a .cmd shim to execFile or invoking a shell.
const npm = process.env.npm_execpath;
const runNpm = (args, options) => npm
  ? run(process.execPath, [npm, ...args], options)
  : run("npm", args, options);
const run = (name, args, options = {}) =>
  execFileSync(name, args, { cwd: root, stdio: "inherit", ...options });
const output = (name, args) =>
  String(run(name, args, { stdio: "pipe", timeout: 15000 })).trim();
function doctor(requireDocker = false) {
  let ok = true;
  const check = (name, fn, required = true) => {
    try {
      console.log(`OK ${name}: ${fn()}`);
    } catch (e) {
      console.log(
        `${required ? "ERROR" : "INFO"} ${name}: ${e.message.split("\n")[0]}`,
      );
      if (required) ok = false;
    }
  };
  console.log(
    `DevOps Academy · ${root}\nHost: ${platform()} ${arch()} · RAM ${Math.round(totalmem() / 1024 ** 3)} GiB`,
  );
  check("Node.js", () => {
    if (Number(process.versions.node.split(".")[0]) !== 24)
      throw new Error("Нужен Node.js24 LTS; см. .node-version");
    return process.version;
  });
  check("npm", () => {
    const version = String(runNpm(["--version"], { stdio: "pipe", timeout: 15000 })).trim();
    if (Number(version.split(".")[0]) !== 11)
      throw new Error("Нужен npm11 из Node24");
    return version;
  });
  check("Git", () => output("git", ["--version"]), false);
  check(
    "Docker",
    () => {
      const info = JSON.parse(
        output("docker", ["info", "--format", "{{json .}}"]),
      );
      if (info.OSType !== "linux") throw new Error("Нужны Linux-контейнеры");
      if (!["aarch64", "arm64", "x86_64", "amd64"].includes(info.Architecture))
        throw new Error(
          "Архитектура Docker не проверена: " + info.Architecture,
        );
      return `daemon ${info.ServerVersion}, ${info.OSType}/${info.Architecture}`;
    },
    requireDocker,
  );
  if (platform() === "darwin" && arch() !== "arm64")
    console.log(
      "INFO: для M4 используйте ARM64 Node и Docker, не Rosetta-версию без причины.",
    );
  console.log(
    "Supabase/платный API не требуются. Docker нужен только для реальных лабораторий.",
  );
  if (!ok) throw new Error("Исправьте обязательные ошибки диагностики.");
}
const action = process.argv[2] || "doctor";
try {
  if (action === "doctor") doctor(process.argv.includes("--docker"));
  else if (action === "setup") {
    doctor();
    runNpm(["ci"]);
    runNpm(["run", "validate-content"]);
  } else if (action === "labs:build") {
    doctor(true);
    run("docker", [
      "build",
      "-t",
      "devops-academy-navigation:1",
      "labs/navigation-files",
    ]);
    run("docker", [
      "build",
      "-t",
      "devops-academy-first-day:1",
      "labs/first-day-files",
    ]);
    run("docker",["build","-t","devops-academy-network:1","labs/network"]);
    run("docker",["build","-t","devops-academy-postgres:1","labs/postgres"]);
    run("docker",["build","-t","devops-academy-ansible:1","labs/ansible"]);
    run("docker",["pull",readFileSync(resolve(root,"labs/compose/registry-image.txt"),"utf8").trim()]);
    run("docker",["build","-t","devops-academy-compose:1","labs/compose"]);
  } else if (action === "labs:stop" || action === "labs:clean") {
    if (action === "labs:clean" && !process.argv.includes("--confirm"))
      throw new Error(
        "Очистка удаляет только временные данные перечисленных одиночных стендов. Для подтверждения: npm run labs:clean -- --confirm",
      );
    for (const [name, id] of [
      ["devops-academy-identity-report","identity-report"],
      ["devops-academy-shift-access","shift-access"],
      ["devops-academy-process-stall","process-stall"],
      ["devops-academy-log-failure","log-failure"],
      ["devops-academy-linux-final-exam","linux-final-exam"],
      ["devops-academy-network-loopback","network-loopback"],
      ["devops-academy-network-final-exam","network-final-exam"],
      ["devops-academy-network-dns-tls","network-dns-tls"],
      ["devops-academy-backup-recovery","backup-recovery"],
      ["devops-academy-bash-backup","bash-backup"],
      ["devops-academy-git-merge","git-merge"],
      ["devops-academy-python-report","python-report"],
      ["devops-academy-rest-report","rest-report"],
      ["devops-academy-sql-report","sql-report"],
      ["devops-academy-automation-exam","automation-exam"],
      ["devops-academy-ansible-config","ansible-config"],
      ["devops-academy-navigation", "navigation-files"],
      ["devops-academy-first-day", "first-day-files"],
    ]) {
      let info;
      try {
        info = JSON.parse(output("docker", ["inspect", name]))[0];
      } catch {
        console.log(
          `${name}: не найден или Docker недоступен; ничего не удалено`,
        );
        continue;
      }
      if (info.Config?.Labels?.["devops-academy.lab"] !== id)
        throw new Error(
          `Имя ${name} занято чужим контейнером, операция запрещена.`,
        );
      run(
        "docker",
        action === "labs:clean" ? ["rm", "-f", name] : ["stop", name],
      );
    }
    console.log(
      "Стенды site-recovery, Compose и Registry заверши отдельно в агенте. Для остановки приложения и агента нажмите Control+C в их окнах. Автоматически чужие процессы не завершаются.",
    );
  } else throw new Error("Неизвестная команда локального окружения");
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
