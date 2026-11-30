import { dateInTimezone, dayPlan, type StudySchedule } from "./index";
export const DAILY_PRESETS = {
  minimal: 120,
  standard: 180,
  intensive: 240,
} as const;
export type StudyKind = "theory" | "practice" | "lab" | "review";
export interface StudyTask {
  id: string;
  title: string;
  kind: StudyKind;
  estimatedMinutes: number;
  prerequisiteSkillIds: string[];
  difficulty: "beginner" | "intermediate" | "advanced";
}
/** Observations must come from actual timed completion, never lesson estimates or fabricated quiz timestamps. */
export interface PaceObservation {
  taskId: string;
  kind: StudyKind;
  estimatedMinutes: number;
  actualMinutes: number;
  completedAt: string;
}
export interface PlanContext {
  studiedSkillIds: string[];
  completedTaskIds: string[];
  fatigued?: boolean;
  labAvailable?: boolean;
  observations?: PaceObservation[];
}
export interface StudyBlock {
  kind: StudyKind | "break";
  minutes: number;
  taskId?: string;
  title: string;
}
export interface DailyPlan {
  date: string;
  budgetMinutes: number;
  blocks: StudyBlock[];
  unallocatedMinutes: number;
  rest: boolean;
}
const validDuration = (minutes: number) =>
  Number.isFinite(minutes) && minutes > 0 && minutes <= 1440;
export function measuredPace(
  observations: readonly PaceObservation[],
  kind: StudyKind,
): number | undefined {
  const entries = observations.filter(
    (o) =>
      o.kind === kind &&
      validDuration(o.actualMinutes) &&
      validDuration(o.estimatedMinutes) &&
      Number.isFinite(Date.parse(o.completedAt)),
  );
  if (entries.length < 3) return undefined;
  const ratios = entries
    .slice(-20)
    .map((o) => o.actualMinutes / o.estimatedMinutes)
    .sort((a, b) => a - b);
  return Math.max(0.5, Math.min(2, ratios[Math.floor(ratios.length / 2)]!));
}
export function weekDates(
  start: string,
  timezone = "Asia/Yekaterinburg",
): string[] {
  const local = /^\d{4}-\d{2}-\d{2}$/.test(start)
    ? start
    : dateInTimezone(start, timezone);
  const timestamp = Date.parse(`${local}T00:00:00Z`);
  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10) !== local
  )
    throw new Error("Некорректная дата плана");
  return Array.from({ length: 7 }, (_, index) =>
    new Date(timestamp + index * 86400000).toISOString().slice(0, 10),
  );
}
/** Rebuild from remaining tasks only; missed sessions never create debt, XP loss or a doubled day. */
export function buildStudyWeek(
  start: string,
  schedule: StudySchedule,
  tasks: readonly StudyTask[],
  context: PlanContext,
): DailyPlan[] {
  const unique = new Set<string>();
  const known = new Set(context.studiedSkillIds);
  const done = new Set(context.completedTaskIds);
  const eligible = tasks.filter((t) => {
    if (unique.has(t.id)) throw new Error("Повторный ID учебной задачи");
    unique.add(t.id);
    if (!validDuration(t.estimatedMinutes))
      throw new Error("Некорректная длительность задачи");
    return (
      !done.has(t.id) &&
      t.prerequisiteSkillIds.every((id) => known.has(id)) &&
      (t.kind !== "lab" || context.labAvailable === true) &&
      (!context.fatigued || t.kind === "review")
    );
  });
  const order: Record<StudyKind, number> = {
    review: 0,
    theory: 1,
    practice: 2,
    lab: 3,
  };
  const pending = eligible
    .map((t) => ({
      ...t,
      remaining: Math.max(
        1,
        Math.round(
          t.estimatedMinutes *
            (measuredPace(context.observations ?? [], t.kind) ?? 1),
        ),
      ),
    }))
    .sort((a, b) => order[a.kind] - order[b.kind]);
  let cursor = 0;
  return weekDates(start, schedule.timezone).map((date) => {
    const budget = dayPlan(date, schedule).minutes;
    let remaining = budget;
    let focusMinutes = 0;
    const blocks: StudyBlock[] = [];
    while (cursor < pending.length && remaining > 0) {
      if (focusMinutes === 50) {
        if (remaining <= 10) break;
        blocks.push({
          kind: "break",
          minutes: 10,
          title: "Перерыв: встать, отойти от экрана",
        });
        remaining -= 10;
        focusMinutes = 0;
      }
      const task = pending[cursor]!;
      const slice = Math.min(task.remaining, remaining, 50 - focusMinutes);
      blocks.push({
        kind: task.kind,
        minutes: slice,
        taskId: task.id,
        title: task.title,
      });
      remaining -= slice;
      task.remaining -= slice;
      focusMinutes += slice;
      if (task.remaining === 0) cursor++;
    }
    return {
      date,
      budgetMinutes: budget,
      blocks,
      unallocatedMinutes: remaining,
      rest: budget === 0,
    };
  });
}
export interface ConfirmedSkillEvidence {
  skillId: string;
  confirmedAt: string;
  activeMinutes: number;
  source: "verified-practice";
}
/** Forecast is an indicative study horizon, never an employment probability or promise. */
export function forecastReadiness(
  now: string,
  requiredSkillIds: readonly string[],
  evidence: readonly ConfirmedSkillEvidence[],
  weeklyMinutes: number,
): {
  status: "insufficient-data" | "criteria-met" | "estimate";
  estimatedDate?: string;
  remainingSkills: number;
  reason: string;
} {
  const clock = Date.parse(now);
  if (
    !Number.isFinite(clock) ||
    !Number.isFinite(weeklyMinutes) ||
    weeklyMinutes < 0
  )
    throw new Error("Некорректные параметры прогноза");
  if (weeklyMinutes === 0)
    return {
      status: "insufficient-data",
      remainingSkills: new Set(requiredSkillIds).size,
      reason:
        "В плане выбран отдых без учебного времени; дата готовности не рассчитывается.",
    };
  const required = new Set(requiredSkillIds);
  const confirmed = new Map<string, ConfirmedSkillEvidence>();
  for (const e of evidence) {
    if (
      e.source === "verified-practice" &&
      required.has(e.skillId) &&
      Number.isFinite(e.activeMinutes) &&
      e.activeMinutes > 0 &&
      Number.isFinite(Date.parse(e.confirmedAt)) &&
      Date.parse(e.confirmedAt) <= clock
    )
      confirmed.set(e.skillId, e);
  }
  const remainingSkills = required.size - confirmed.size;
  if (required.size === 0)
    return {
      status: "insufficient-data",
      remainingSkills,
      reason: "Не заданы обязательные компетенции маршрута.",
    };
  if (remainingSkills === 0)
    return {
      status: "criteria-met",
      remainingSkills,
      reason: "Учебные критерии подтверждены; это не гарантия трудоустройства.",
    };
  if (confirmed.size < 3)
    return {
      status: "insufficient-data",
      remainingSkills,
      reason:
        "Нужно минимум три подтверждённые практические компетенции с измеренным временем.",
    };
  const dates = [...confirmed.values()].map((e) => Date.parse(e.confirmedAt));
  if (Math.max(...dates) - Math.min(...dates) < 7 * 86400000)
    return {
      status: "insufficient-data",
      remainingSkills,
      reason:
        "Нужно минимум семь дней наблюдений, чтобы не выдавать краткий рывок за устойчивый темп.",
    };
  const minutesPerSkill =
    [...confirmed.values()].reduce((sum, e) => sum + e.activeMinutes, 0) /
    confirmed.size;
  const weeks = (remainingSkills * minutesPerSkill) / weeklyMinutes;
  return {
    status: "estimate",
    remainingSkills,
    estimatedDate: new Date(
      clock + Math.ceil(weeks * 7) * 86400000,
    ).toISOString(),
    reason:
      "Ориентир по измеренному времени подтверждённых компетенций. Сложность новых тем может изменить срок; это не дата получения оффера.",
  };
}
