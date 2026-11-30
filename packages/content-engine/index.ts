import { z } from "zod";

/** Git-owned content. Reading a lesson never constitutes skill evidence. */
export interface Lesson {
  id: string;
  version: string;
  stageId: string;
  chapterId: string;
  title: string;
  description: string;
  estimatedMinutes: number;
  difficulty: string;
  prerequisites: string[];
  learningObjectives: string[];
  introducedTerms: { term: string; definition: string }[];
  skillIds: string[];
  contentBlocks: { id: string; title: string; body: string }[];
  practiceTasks: PracticeTask[];
  assessmentIds: string[];
  labIds: string[];
  reviewCards: {
    id: string;
    prompt: string;
    answer: string;
    skillIds: string[];
  }[];
  interviewQuestions: string[];
  references: { title: string; url: string }[];
  publicationStatus: string;
  markdownPath: string;
}
export interface PracticeTask {
  id: string;
  prompt: string;
  options: { id: string; text: string }[];
  correctOptionIds: string[];
  explanation: string;
  hints: string[];
  alternativeTask: string;
}
export interface Skill {
  id: string;
  title: string;
  prerequisites: string[];
}
export interface ContentIssue {
  lessonId: string;
  message: string;
}

const text = z.string().trim().min(1);
const referencesSchema = z.object({ title: text, url: z.url() });
export const lessonSchema = z.object({
  id: text,
  version: text,
  stageId: text,
  chapterId: text,
  title: text,
  description: text,
  estimatedMinutes: z.number().positive().finite(),
  difficulty: text,
  prerequisites: z.array(text),
  learningObjectives: z.array(text).min(1),
  introducedTerms: z.array(z.object({ term: text, definition: text })).min(1),
  skillIds: z.array(text).min(1),
  contentBlocks: z.array(z.object({ id: text, title: text, body: text })),
  practiceTasks: z
    .array(
      z.object({
        id: text,
        prompt: text,
        options: z.array(z.object({ id: text, text })).min(2),
        correctOptionIds: z.array(text).min(1),
        explanation: text,
        hints: z.array(text).length(4),
        alternativeTask: text,
      }),
    )
    .min(1),
  assessmentIds: z.array(text).min(1),
  labIds: z.array(text),
  reviewCards: z
    .array(
      z.object({
        id: text,
        prompt: text,
        answer: text,
        skillIds: z.array(text).min(1),
      }),
    )
    .min(1),
  interviewQuestions: z.array(text).min(1),
  references: z.array(referencesSchema).min(1),
  publicationStatus: z.enum(["draft", "reviewed", "published", "archived"]),
  markdownPath: text,
});
const skillSchema = z.object({
  id: text,
  title: text,
  prerequisites: z.array(text),
});

/** Throws no exceptions: all author-facing failures are returned together. */
export function validateLessons(
  input: unknown,
  skillInput: unknown,
  labIds: string[] = [],
): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const parsed = z.array(lessonSchema).safeParse(input);
  const parsedSkills = z.array(skillSchema).safeParse(skillInput);
  if (!parsed.success)
    return parsed.error.issues.map((i) => ({
      lessonId: String(i.path[0] ?? "catalog"),
      message: `${i.path.join(".")}: ${i.message}`,
    }));
  if (!parsedSkills.success)
    return parsedSkills.error.issues.map((i) => ({
      lessonId: "skills",
      message: `${i.path.join(".")}: ${i.message}`,
    }));
  const lessons = parsed.data;
  const skills = parsedSkills.data;
  const ids = new Set<string>();
  const allIds = new Set<string>();
  const skillSet = new Set(skills.map((s) => s.id));
  const lessonSet = new Set(lessons.map((l) => l.id));
  const labSet = new Set(labIds);
  const issue = (lessonId: string, message: string) =>
    issues.push({ lessonId, message });
  const unique = (owner: string, id: string) => {
    if (!id || allIds.has(id))
      issue(owner, `Пустой или повторный идентификатор: ${id}`);
    allIds.add(id);
  };
  for (const skill of skills) {
    if (ids.has(skill.id)) issue(skill.id, "Повторный ID компетенции");
    ids.add(skill.id);
    for (const p of skill.prerequisites)
      if (!skillSet.has(p)) issue(skill.id, `Неизвестная компетенция: ${p}`);
  }
  for (const lesson of lessons) {
    unique(lesson.id, lesson.id);
    for (const key of [
      "version",
      "stageId",
      "chapterId",
      "title",
      "description",
      "difficulty",
      "markdownPath",
    ] as const)
      if (typeof lesson[key] !== "string" || !lesson[key].trim())
        issue(lesson.id, `Обязательное поле: ${key}`);
    if (
      !["draft", "reviewed", "published", "archived"].includes(
        lesson.publicationStatus,
      )
    )
      issue(lesson.id, "Неизвестный статус публикации");
    if (
      !Number.isFinite(lesson.estimatedMinutes) ||
      lesson.estimatedMinutes <= 0
    )
      issue(lesson.id, "Некорректная продолжительность");
    for (const p of lesson.prerequisites)
      if (!lessonSet.has(p)) issue(lesson.id, `Неизвестный урок: ${p}`);
    for (const s of lesson.skillIds)
      if (!skillSet.has(s)) issue(lesson.id, `Неизвестная компетенция: ${s}`);
    for (const lab of lesson.labIds)
      if (!labSet.has(lab)) issue(lesson.id, `Неизвестная лаборатория: ${lab}`);
    if (!lesson.learningObjectives.length || !lesson.skillIds.length)
      issue(lesson.id, "Нет целей или компетенций");
    if (!lesson.practiceTasks.length || !lesson.assessmentIds.length)
      issue(lesson.id, "Нет активной части или проверки");
    const tasks = new Set(lesson.practiceTasks.map((t) => t.id));
    for (const id of lesson.assessmentIds)
      if (!tasks.has(id)) issue(lesson.id, `Проверка не найдена: ${id}`);
    if (!lesson.references.length) issue(lesson.id, "Нет источников");
    for (const ref of lesson.references) {
      try {
        if (new URL(ref.url).protocol !== "https:")
          issue(lesson.id, "Источник должен использовать HTTPS");
      } catch {
        issue(lesson.id, "Некорректный URL источника");
      }
    }
    if (
      lesson.publicationStatus === "published" &&
      (lesson.contentBlocks.length < 4 ||
        lesson.contentBlocks.some((b) => b.body.trim().length < 80))
    )
      issue(lesson.id, "Недостаточно содержательный опубликованный материал");
    for (const block of lesson.contentBlocks) unique(lesson.id, block.id);
    for (const task of lesson.practiceTasks) {
      unique(lesson.id, task.id);
      const options = new Set(task.options.map((o) => o.id));
      if (options.size !== task.options.length)
        issue(lesson.id, "Повторные варианты ответа");
      if (task.hints.length !== 4 || task.hints.some((h) => !h.trim()))
        issue(lesson.id, "Нужны четыре последовательные подсказки");
      if (
        !task.correctOptionIds.length ||
        task.correctOptionIds.some((id) => !options.has(id))
      )
        issue(lesson.id, "Недействительный ключ ответа");
      if (!task.explanation.trim() || !task.alternativeTask.trim())
        issue(lesson.id, "Нет разбора или альтернативной задачи");
    }
    for (const card of lesson.reviewCards) {
      unique(lesson.id, card.id);
      if (!card.prompt.trim() || !card.answer.trim())
        issue(lesson.id, "Пустая карточка повторения");
      for (const skill of card.skillIds)
        if (!skillSet.has(skill))
          issue(lesson.id, "Карточка ссылается на неизвестный навык");
    }
  }
  function detectCycles(
    nodes: { id: string; prerequisites: string[] }[],
    kind: string,
  ) {
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const active = new Set<string>();
    const done = new Set<string>();
    function visit(id: string) {
      if (active.has(id)) {
        issue(id, `Цикл зависимостей: ${kind}`);
        return;
      }
      if (done.has(id)) return;
      active.add(id);
      for (const p of nodeMap.get(id)?.prerequisites ?? []) visit(p);
      active.delete(id);
      done.add(id);
    }
    for (const n of nodes) visit(n.id);
  }
  detectCycles(lessons, "уроки");
  detectCycles(skills, "компетенции");
  return issues;
}

export function publishedLessons(lessons: Lesson[]): Lesson[] {
  return lessons.filter((lesson) => lesson.publicationStatus === "published");
}
