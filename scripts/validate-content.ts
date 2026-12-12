import { readFileSync } from "node:fs";
import lessons from "../content/lessons/index.json";
import skills from "../content/curriculum/skills.json";
import { validateLessons } from "../packages/content-engine";
import missions from "../content/personalization/missions.json";
import { validateMissions } from "../packages/content-engine/personalization";
const issues = validateLessons(lessons, skills, [
  "site-recovery", "network-dns-tls", "network-loopback", "network-final-exam", "backup-recovery", "bash-backup", "git-merge", "python-report", "rest-report", "sql-report", "automation-exam", "ansible-config", "compose-release", "release-publish", "linux-final-exam", "identity-report",
  "process-stall",
  "log-failure",
  "shift-access",
  "navigation-files",
  "first-day-files",
]);
for (const message of validateMissions(missions, lessons))
  issues.push({ lessonId: "personalization", message });
for (const lesson of lessons) {
  try {
    const body = readFileSync(lesson.markdownPath, "utf8");
    for (const match of body.matchAll(/^## ((?:Итоговая практика |Практика [0-9]|BREW CONTROL — ).+)$/gm)) {
      if (!lesson.contentBlocks.some((block) => block.title === match[1]))
        issues.push({ lessonId: lesson.id, message: `Задание отсутствует в интерфейсе: ${match[1]}` });
    }
    for (const block of lesson.contentBlocks) {
      if (!body.includes(`## ${block.title}\n\n${block.body}`))
        issues.push({
          lessonId: lesson.id,
          message: `Markdown/JSON расходятся: ${block.id}`,
        });
    }
    if (body.trim().length < 100)
      issues.push({ lessonId: lesson.id, message: "Пустой Markdown-файл" });
  } catch {
    issues.push({ lessonId: lesson.id, message: "Markdown-файл отсутствует" });
  }
}
if (issues.length) {
  console.error(issues);
  process.exitCode = 1;
} else
  console.log(
    `Контент: уроков — ${lessons.length}; структура и зависимости корректны.`,
  );
