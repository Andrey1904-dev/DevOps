import { readFileSync, writeFileSync } from "node:fs";
import { lessonSchema } from "../packages/content-engine";
import { type Mission } from "../packages/content-engine/personalization";
const order = JSON.parse(
  readFileSync("content/curriculum/order.json", "utf8"),
) as string[];
const lessons = order.map((id) =>
  lessonSchema.parse(
    JSON.parse(readFileSync(`content/lessons/${id}.json`, "utf8")),
  ),
);
const existingSkills = JSON.parse(
  readFileSync("content/curriculum/skills.json", "utf8"),
) as { id: string; title: string; prerequisites: string[] }[];
const skillMap = new Map(existingSkills.map((s) => [s.id, s]));
for (const l of lessons)
  for (const id of l.skillIds)
    if (!skillMap.has(id))
      skillMap.set(id, {
        id,
        title: l.title,
        prerequisites: [
          ...new Set(
            l.prerequisites.flatMap(
              (p) => lessons.find((x) => x.id === p)?.skillIds ?? [],
            ),
          ),
        ],
      });
writeFileSync(
  "content/curriculum/skills.json",
  JSON.stringify([...skillMap.values()], null, 2) + "\n",
);
const original = JSON.parse(
  readFileSync("content/personalization/missions.json", "utf8"),
) as Mission[];
const missions: Mission[] = [];
const orgs = [
  ["gaming", "VICE NETWORK"],
  ["cars", "BAVARIA PERFORMANCE"],
  ["cloud", "LS CLOUD"],
  ["corporate", "BREW CONTROL"],
] as const;
for (const l of lessons)
  for (const task of l.practiceTasks) {
    const prior = original.find((m) => m.taskId === task.id);
    if (prior) {
      missions.push(prior);
      continue;
    }
    const linux =
      order.indexOf(l.id) >= order.indexOf("terminal-basics") &&
      order.includes("terminal-basics");
    const tools = linux
      ? [
          "Инструменты, объяснённые в тексте текущего и предыдущих уроков",
          "Изолированный учебный каталог в локальном Linux",
          "Выбор ответа и личная заметка",
        ]
      : [
          "Текст текущего и предыдущих уроков",
          "Выбор ответа",
          "Личная заметка",
        ];
    const prerequisiteSkillIds = [
      ...new Set(
        l.prerequisites.flatMap(
          (id) => lessons.find((x) => x.id === id)?.skillIds ?? [],
        ),
      ),
    ];
    missions.push({
      lessonId: l.id,
      taskId: task.id,
      difficulty: l.difficulty,
      prerequisiteSkillIds,
      assessedSkillIds: l.skillIds,
      allowedTools: tools,
      expectedResults: [
        "Верный ответ по объяснённым понятиям и собственное объяснение; практический результат проверяется отдельно.",
      ],
      objectiveCriteria: [
        "Выбранные ID совпадают с каноническим ключом задания.",
        "Подсказки и ИИ фиксируются; просмотр и закрытый вопрос не подтверждают практический навык.",
        "Открытый разбор требует ручной проверки.",
      ],
      variants: orgs.map(([theme, organization]) => ({
        id: `${task.id}-${theme}-v1`,
        theme,
        organization,
        character: l.id.includes("internet") ? "Артём" : "Виктор",
        title: l.title,
        briefing: `NEXUS Infrastructure готовит передачу заявки команды ${organization}. Разберите условия до изменений. Используйте только уже объяснённые понятия; дополнительные инструменты не требуются.`,
        businessReason:
          theme === "gaming"
            ? "Игрокам нужен работающий и сохраняющий данные сервис. Команде нужен обоснованный результат вместо догадки."
            : theme === "cars"
              ? "Сотрудники автосервиса должны выполнять записи и сохранять документы. Проверьте техническое решение до изменения рабочего места."
              : theme === "cloud"
                ? "Команде учебного облака нужен воспроизводимый результат и понятный отчёт о состоянии системы."
                : "Сотрудникам складского учёта нужны сохранные документы и исправные рабочие места.",
        prompt: task.prompt.replace(
          /VICE NETWORK|BAVARIA PERFORMANCE|LS CLOUD|CITY DRIVE|BREW CONTROL/g,
          organization,
        ),
      })),
    });
  }
writeFileSync(
  "content/personalization/missions.json",
  JSON.stringify(missions, null, 2) + "\n",
);
console.log(
  `Подготовлено ${lessons.length} уроков, ${missions.length} контрактов.`,
);
