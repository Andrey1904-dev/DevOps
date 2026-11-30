import { z } from "zod";
import {
  interestTopics,
  type Personalization,
  selectedTopic,
} from "../domain/src/personalization";
import type { Lesson } from "./index";
const text = z.string().trim().min(1);
export const missionSchema = z
  .object({
    lessonId: text,
    taskId: text,
    difficulty: text,
    prerequisiteSkillIds: z.array(text),
    assessedSkillIds: z.array(text).min(1),
    allowedTools: z.array(text).min(1),
    expectedResults: z.array(text).min(1),
    objectiveCriteria: z.array(text).min(1),
    variants: z
      .array(
        z
          .object({
            id: text,
            theme: z.enum(interestTopics),
            organization: text,
            character: text,
            title: text,
            briefing: text,
            businessReason: text,
            prompt: text,
          })
          .strict(),
      )
      .min(2),
  })
  .strict();
export type Mission = z.infer<typeof missionSchema>;
export function validateMissions(input: unknown, lessons: Lesson[]): string[] {
  const parsed = z.array(missionSchema).safeParse(input);
  if (!parsed.success)
    return parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
  const errors: string[] = [];
  const ids = new Set<string>();
  const taskIds = new Set<string>();
  for (const m of parsed.data) {
    const l = lessons.find((l) => l.id === m.lessonId);
    if (!l || !l.practiceTasks.some((t) => t.id === m.taskId)) {
      errors.push(`Неизвестное задание ${m.taskId}`);
      continue;
    }
    if (taskIds.has(m.taskId)) errors.push(`Повторный контракт ${m.taskId}`);
    taskIds.add(m.taskId);
    const expected = [
      ...new Set(
        l.prerequisites.flatMap(
          (id) => lessons.find((x) => x.id === id)?.skillIds ?? [],
        ),
      ),
    ].sort();
    if (
      JSON.stringify(expected) !==
      JSON.stringify([...m.prerequisiteSkillIds].sort())
    )
      errors.push(`Предварительные навыки изменены: ${m.taskId}`);
    if (
      JSON.stringify([...l.skillIds].sort()) !==
        JSON.stringify([...m.assessedSkillIds].sort()) ||
      m.difficulty !== l.difficulty
    )
      errors.push(`Контракт сложности изменён: ${m.taskId}`);
    for (const v of m.variants) {
      if (ids.has(v.id)) errors.push(`Повторный вариант ${v.id}`);
      ids.add(v.id);
    }
    if (new Set(m.variants.map((v) => v.theme)).size !== m.variants.length)
      errors.push(`Повторная тематика ${m.taskId}`);
  }
  for (const l of lessons.filter((l) => l.publicationStatus === "published"))
    for (const t of l.practiceTasks)
      if (!taskIds.has(t.id))
        errors.push(`Нет контракта персонализации ${t.id}`);
  return errors;
}
export function selectVariant(
  mission: Mission,
  profile: Personalization,
  ordinal = 0,
) {
  const topic = selectedTopic(profile, ordinal);
  return (
    mission.variants.find((v) => v.theme === topic) ?? mission.variants[0]!
  );
}
/** Side tickets are offered only when prerequisite competencies have been studied. No clock, penalty or XP bonus. */
export function eligibleSideMissions(
  missions: Mission[],
  studiedSkillIds: string[],
) {
  return missions.filter((m) =>
    m.prerequisiteSkillIds.every((id) => studiedSkillIds.includes(id)),
  );
}
/** Every themed variant uses the same canonical assessment key, never a themed copy of the checker. */
export function checkMissionAnswer(
  lesson: Lesson,
  mission: Mission,
  variantId: string,
  selected: string[],
): boolean {
  const task = lesson.practiceTasks.find((t) => t.id === mission.taskId);
  if (
    !task ||
    mission.lessonId !== lesson.id ||
    !mission.variants.some((v) => v.id === variantId)
  )
    throw new Error("Неизвестное задание или вариант");
  if (
    new Set(selected).size !== selected.length ||
    selected.some((id) => !task.options.some((o) => o.id === id))
  )
    throw new Error("Неизвестный или повторный вариант ответа");
  return (
    [...selected].sort().join("|") ===
    [...task.correctOptionIds].sort().join("|")
  );
}
