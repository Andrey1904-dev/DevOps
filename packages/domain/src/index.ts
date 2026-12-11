/** Personal learning evidence is not an independent certification. */
export interface LearningEvent {
  id: string;
  type: "quiz-submitted" | "lab-checked";
  lessonId: string;
  assessmentId: string;
  occurredAt: string;
  correct: boolean;
  hintLevel: 0 | 1 | 2 | 3 | 4;
  usedAI: boolean;
  lessonVersion?: string;
  variantId?: string;
  selectedOptionIds?: string[];
}

export const labLessons = {
 "site-recovery":"site-recovery",
 "release-publish":"registry-release-lab",
 "compose-release":"compose-foundations",
 "ansible-config":"ansible-foundations",
 "automation-exam":"automation-exam",
 "sql-report":"sql-postgres-report",
 "rest-report":"python-rest-api",
 "python-report":"python-json",
 "git-merge":"git-branches",
 "bash-backup":"bash-safe-backup",
 "backup-recovery":"linux-storage",
 "network-dns-tls":"network-names-web",
 "network-final-exam":"network-final-exam",
 "network-loopback":"network-loopback",
  "linux-final-exam": "linux-final-exam",
  "log-failure": "linux-logs",
  "process-stall": "linux-signals",
  "shift-access": "linux-access",
  "identity-report": "linux-identity",
  "navigation-files": "linux-navigation",
  "first-day-files": "first-day-finale",
  "gennady-legacy": "gennady-legacy",
} as const;
export const XP_REWARDS = Object.freeze({
  theory: 10,
  lab: 40,
  boss: 100,
  exam: 150,
});
export const REVIEW_INTERVALS = [1, 3, 7, 14, 30, 60] as const;
export const DEFAULT_TIMEZONE = "Asia/Yekaterinburg";

export function requiredXP(level: number): number {
  if (!Number.isInteger(level) || level < 1)
    throw new RangeError("Уровень должен быть целым числом от 1");
  return Math.floor(100 * Math.pow(level - 1, 1.5));
}

export function levelForXP(xp: number): number {
  if (!Number.isSafeInteger(xp) || xp < 0)
    throw new RangeError("XP должен быть неотрицательным целым числом");
  let level = Math.floor(Math.pow(xp / 100, 2 / 3)) + 1;
  while (requiredXP(level + 1) <= xp) level += 1;
  while (requiredXP(level) > xp) level -= 1;
  return level;
}

/** Merge preserves every distinct attempt; conflicting identities are rejected rather than overwritten. */
export function mergeEvents(
  local: readonly LearningEvent[],
  remote: readonly LearningEvent[],
): LearningEvent[] {
  const result = new Map<string, LearningEvent>();
  for (const event of [...local, ...remote]) {
    validateEvent(event);
    const prior = result.get(event.id);
    if (prior && !sameEvent(prior, event))
      throw new Error(`Конфликт события: ${event.id}`);
    result.set(event.id, { ...event });
  }
  return [...result.values()].sort(
    (a, b) =>
      a.occurredAt.localeCompare(b.occurredAt) || a.id.localeCompare(b.id),
  );
}

function sameEvent(a: LearningEvent, b: LearningEvent): boolean {
  return (
    a.id === b.id &&
    a.type === b.type &&
    a.lessonId === b.lessonId &&
    a.assessmentId === b.assessmentId &&
    a.occurredAt === b.occurredAt &&
    a.correct === b.correct &&
    a.hintLevel === b.hintLevel &&
    a.usedAI === b.usedAI &&
    a.lessonVersion === b.lessonVersion &&
    a.variantId === b.variantId &&
    JSON.stringify(a.selectedOptionIds?.slice().sort()) ===
      JSON.stringify(b.selectedOptionIds?.slice().sort())
  );
}

export function validateEvent(event: LearningEvent): void {
  if (
    !event ||
    typeof event !== "object" ||
    typeof event.id !== "string" ||
    !event.id.trim() ||
    (event.type !== "quiz-submitted" &&
      !(
        event.type === "lab-checked" &&
        Object.hasOwn(labLessons, event.assessmentId) &&
        labLessons[event.assessmentId as keyof typeof labLessons] ===
          event.lessonId
      )) ||
    typeof event.lessonId !== "string" ||
    !event.lessonId.trim() ||
    typeof event.assessmentId !== "string" ||
    !event.assessmentId.trim() ||
    typeof event.occurredAt !== "string" ||
    !Number.isFinite(Date.parse(event.occurredAt)) ||
    typeof event.correct !== "boolean" ||
    typeof event.usedAI !== "boolean" ||
    !Number.isInteger(event.hintLevel) ||
    event.hintLevel < 0 ||
    event.hintLevel > 4 ||
    (event.variantId !== undefined &&
      (typeof event.variantId !== "string" ||
        !event.variantId.trim() ||
        event.variantId.length > 200)) ||
    (event.lessonVersion !== undefined &&
      (typeof event.lessonVersion !== "string" ||
        !event.lessonVersion.trim() ||
        event.lessonVersion.length > 200)) ||
    (event.selectedOptionIds !== undefined &&
      (!Array.isArray(event.selectedOptionIds) ||
        event.selectedOptionIds.length > 100 ||
        event.selectedOptionIds.some(
          (item) =>
            typeof item !== "string" || !item.trim() || item.length > 200,
        ) ||
        new Set(event.selectedOptionIds).size !==
          event.selectedOptionIds.length))
  ) {
    throw new Error("Некорректное учебное событие");
  }
}

export interface LearningProgress {
  practicalLessonIds: string[];
  xp: number;
  level: number;
  completedLessonIds: string[];
  theoryLessonIds: string[];
  independentLessonIds: string[];
  attempts: number;
}

export function deriveProgress(
  events: readonly LearningEvent[],
  requirements?: Readonly<Record<string, readonly string[]>>,
): LearningProgress {
  const attempts = mergeEvents([], events);
  const practical = new Set<string>();
  const theory = new Set<string>();
  const independent = new Set<string>();
  for (const attempt of attempts) {
    if (!attempt.correct) continue;
    if (attempt.type === "lab-checked") {
      practical.add(attempt.lessonId);
      continue;
    }
    theory.add(attempt.lessonId);
    // This means only an independently passed theory check, never confirmed practical mastery.
    if (attempt.hintLevel === 0 && !attempt.usedAI)
      independent.add(attempt.lessonId);
  }
  // One award per stable lesson ID: reload, repeated attempts, and content revisions cannot farm XP.
  const xp =
    theory.size * XP_REWARDS.theory +
    [...practical].reduce(
      (total, id) =>
        total +
        ((id === "linux-final-exam" || id === "network-final-exam" || id === "automation-exam")
          ? XP_REWARDS.exam
          : id === "gennady-legacy"
            ? XP_REWARDS.boss
            : XP_REWARDS.lab),
      0,
    );
  if (requirements) {
    for (const lessonId of [...theory]) {
      const required = requirements[lessonId];
      if (
        !required?.length ||
        !required.every((id) =>
          attempts.some(
            (a) =>
              a.lessonId === lessonId && a.assessmentId === id && a.correct,
          ),
        )
      )
        theory.delete(lessonId);
    }
    for (const lessonId of [...independent]) {
      const required = requirements[lessonId];
      if (
        !required?.length ||
        !required.every((id) =>
          attempts.some(
            (a) =>
              a.lessonId === lessonId &&
              a.assessmentId === id &&
              a.correct &&
              a.hintLevel === 0 &&
              !a.usedAI,
          ),
        )
      )
        independent.delete(lessonId);
    }
  }
  return {
    practicalLessonIds: [...practical],
    xp,
    level: levelForXP(xp),
    completedLessonIds: [...theory],
    theoryLessonIds: [...theory],
    independentLessonIds: [...independent],
    attempts: attempts.length,
  };
}

export interface ReviewState {
  lastReviewedAt: string | null;
  nextReviewAt: string;
  intervalDays: number;
  intervalIndex: number;
  successes: number;
  failures: number;
  history: { at: string; quality: ReviewQuality }[];
}
export type ReviewQuality = "again" | "hard" | "good" | "easy";

export function createReview(now: string): ReviewState {
  const at = new Date(now);
  if (!Number.isFinite(at.getTime()))
    throw new Error("Некорректная дата повторения");
  return {
    lastReviewedAt: null,
    nextReviewAt: new Date(at.getTime() + 86_400_000).toISOString(),
    intervalDays: 1,
    intervalIndex: 0,
    successes: 0,
    failures: 0,
    history: [],
  };
}

export function scheduleReview(
  previous: ReviewState | undefined,
  quality: ReviewQuality,
  now: string,
): ReviewState {
  const at = new Date(now);
  if (!Number.isFinite(at.getTime()))
    throw new Error("Некорректная дата повторения");
  if (!["again", "hard", "good", "easy"].includes(quality))
    throw new Error("Некорректная оценка ответа");
  const previousIndex = previous?.history.length ? previous.intervalIndex : -1;
  let index: number;
  if (quality === "again") index = 0;
  else if (quality === "hard") index = Math.max(0, previousIndex - 1);
  else
    index = Math.min(
      REVIEW_INTERVALS.length - 1,
      previousIndex + (quality === "easy" ? 2 : 1),
    );
  const intervalDays = REVIEW_INTERVALS[index]!;
  return {
    lastReviewedAt: at.toISOString(),
    nextReviewAt: new Date(
      at.getTime() + intervalDays * 86_400_000,
    ).toISOString(),
    intervalDays,
    intervalIndex: index,
    successes: (previous?.successes ?? 0) + (quality === "again" ? 0 : 1),
    failures: (previous?.failures ?? 0) + (quality === "again" ? 1 : 0),
    history: [...(previous?.history ?? []), { at: at.toISOString(), quality }],
  };
}

export interface StudySchedule {
  /** Omitted mode preserves legacy 2/2 records. New accounts use daily. */
  mode?: "daily" | "shift";
  dailyMinutes?: number;
  weekdayMinutes?: Partial<
    Record<"0" | "1" | "2" | "3" | "4" | "5" | "6", number>
  >;
  /** The first of two consecutive working days; never inferred from weekdays. */
  cycleStart: string;
  timezone?: string;
  workMinutes?: number;
  offMinutes?: number;
  overrides?: Record<string, number>;
}

function parseDay(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new Error("Ожидается дата YYYY-MM-DD");
  const parsed = Date.parse(`${value}T00:00:00Z`);
  if (
    !Number.isFinite(parsed) ||
    new Date(parsed).toISOString().slice(0, 10) !== value
  )
    throw new Error("Некорректная календарная дата");
  return Math.floor(parsed / 86_400_000);
}

export function dateInTimezone(
  instant: string | Date,
  timezone = DEFAULT_TIMEZONE,
): string {
  const date = typeof instant === "string" ? new Date(instant) : instant;
  if (!Number.isFinite(date.getTime())) throw new Error("Некорректная дата");
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (kind: string) =>
    parts.find((item) => item.type === kind)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function dayPlan(
  date: string,
  schedule: StudySchedule,
): {
  date: string;
  isWorkDay: boolean;
  minutes: number;
  mode: "daily" | "shift";
  isRestDay: boolean;
} {
  const localDay = /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? date
    : dateInTimezone(date, schedule.timezone);
  const difference = parseDay(localDay) - parseDay(schedule.cycleStart);
  const cycleIndex = ((difference % 4) + 4) % 4;
  const isWorkDay = cycleIndex < 2;
  const mode = schedule.mode ?? "shift";
  const weekday = String(new Date(`${localDay}T00:00:00Z`).getUTCDay()) as
    "0" | "1" | "2" | "3" | "4" | "5" | "6";
  const minutes =
    schedule.overrides?.[localDay] ??
    (mode === "daily"
      ? (schedule.weekdayMinutes?.[weekday] ?? schedule.dailyMinutes ?? 180)
      : isWorkDay
        ? (schedule.workMinutes ?? 90)
        : (schedule.offMinutes ?? 180));
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440)
    throw new Error("Некорректная учебная нагрузка");
  return {
    date: localDay,
    isWorkDay: mode === "daily" ? minutes > 0 : isWorkDay,
    minutes,
    mode,
    isRestDay: minutes === 0,
  };
}
