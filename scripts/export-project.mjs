import { execFileSync } from "node:child_process";
import { mkdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve, join } from "node:path";
const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const dir = resolve(process.argv[2] || join(root, ".local", "export"));
const bundle = join(dir, "devops-academy.bundle");
const source = join(dir, "devops-academy-source.tar.gz");
try {
  if (
    execFileSync("git", ["status", "--porcelain"], {
      cwd: root,
      encoding: "utf8",
    }).trim()
  )
    throw new Error("Сначала сохраните проверенное рабочее дерево коммитом.");
  if (existsSync(bundle) || existsSync(source))
    throw new Error(
      "Экспорт уже существует. Укажите новый каталог, чтобы сохранить предыдущую копию.",
    );
  mkdirSync(dir, { recursive: true });
  execFileSync("git", ["bundle", "create", bundle, "--all"], {
    cwd: root,
    stdio: "inherit",
  });
  execFileSync("git", ["bundle", "verify", bundle], {
    cwd: root,
    stdio: "inherit",
  });
  execFileSync(
    "git",
    ["archive", "--format=tar.gz", "--output=" + source, "HEAD"],
    { cwd: root, stdio: "inherit" },
  );
  console.log(
    `Готово: ${bundle}\nИсходники: ${source}\nВключены только Git-данные; пользовательский IndexedDB-прогресс экспортируется отдельно в приложении.`,
  );
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
