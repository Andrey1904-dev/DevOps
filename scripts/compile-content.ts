import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { lessonSchema, validateLessons } from "../packages/content-engine";
import { z } from "zod";
const order = JSON.parse(
  readFileSync("content/curriculum/order.json", "utf8"),
) as string[];
const lessons = order.map((id) =>
  lessonSchema.parse(
    JSON.parse(readFileSync(`content/lessons/${id}.json`, "utf8")),
  ),
);
if (new Set(order).size !== order.length)
  throw new Error("Повторный урок в порядке обучения");
for (const l of lessons) {
  if (l.id !== order[lessons.indexOf(l)])
    throw new Error("ID источника расходится с именем файла");
  if (l.markdownPath !== `content/lessons/${l.id}.md`)
    throw new Error(`Неканонический путь Markdown ${l.id}`);
  if (!existsSync(l.markdownPath)) throw new Error(`Нет Markdown ${l.id}`);
}
const skills = JSON.parse(
  readFileSync("content/curriculum/skills.json", "utf8"),
);
const issues = validateLessons(lessons, skills, [
  "site-recovery", "network-dns-tls", "network-loopback", "network-final-exam", "backup-recovery", "bash-backup", "git-merge", "python-report", "rest-report", "sql-report", "automation-exam", "ansible-config", "compose-release", "release-publish", "linux-final-exam", "identity-report",
  "process-stall",
  "log-failure",
  "shift-access",
  "navigation-files",
  "first-day-files",
]);
if (issues.length) throw new Error(JSON.stringify(issues));
writeFileSync(
  "content/lessons/index.json",
  JSON.stringify(z.array(lessonSchema).parse(lessons), null, 2) + "\n",
);
console.log(
  `Собран каталог ${lessons.length} уроков из индивидуальных источников.`,
);
