import {paceRecord} from "./paceRecord";
import { careerRecord } from "./careerRecords";
import Dexie, { type EntityTable } from "dexie";
import { z } from "zod";
import {
  ticketStateSchema,
  mergeTicketStates,
} from "../../../packages/domain/src/tickets";
import { personalizationSchema } from "../../../packages/domain/src/personalization";
import {
  type LearningEvent,
  type ReviewState,
  type StudySchedule,
  mergeEvents,
} from "../../../packages/domain/src";

export interface SettingRecord {
  id: string;
  value: unknown;
}
export interface ReviewRecord {
  id: string;
  state: ReviewState;
  lessonId: string;
}
class AcademyDB extends Dexie {
  events!: EntityTable<LearningEvent, "id">;
  settings!: EntityTable<SettingRecord, "id">;
  reviews!: EntityTable<ReviewRecord, "id">;
  constructor() {
    super("devops-academy-v1");
    this.version(1).stores({
      events: "id,lessonId,occurredAt",
      settings: "id",
      reviews: "id,lessonId",
    });
  }
}
export const db = new AcademyDB();
export const defaultSchedule: StudySchedule = {
  mode: "daily",
  dailyMinutes: 180,
  cycleStart: "2026-11-30",
  timezone: "Asia/Yekaterinburg",
  workMinutes: 90,
  offMinutes: 180,
};

const id = z.string().trim().min(1).max(200);
const instant = z.iso.datetime({ offset: true });
const calendarDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    return (
      Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }, "Некорректная календарная дата");
const minutes = z.number().int().min(0).max(1440);
export const scheduleSchema = z
  .object({
    mode: z.enum(["daily", "shift"]).optional(),
    dailyMinutes: z.number().int().min(120).max(240).optional(),
    weekdayMinutes: z
      .partialRecord(z.enum(["0", "1", "2", "3", "4", "5", "6"]), minutes)
      .optional(),
    cycleStart: calendarDay,
    timezone: z
      .string()
      .max(100)
      .refine((value) => {
        try {
          new Intl.DateTimeFormat("ru", { timeZone: value });
          return true;
        } catch {
          return false;
        }
      })
      .optional(),
    workMinutes: minutes.optional(),
    offMinutes: minutes.optional(),
    overrides: z
      .record(calendarDay, minutes)
      .refine((value) => Object.keys(value).length <= 3660)
      .optional(),
  })
  .strict();
const settingSchema = z.union([
  z.object({
    id: z.literal("workshop-trail:v1"),
    value: z.array(z.string().regex(/^[a-z0-9-]+$/).max(64)).max(100),
  }).strict(),
  z.object({
    id: z.string().regex(/^workshop:v1:[a-z0-9-]+$/).max(100),
    value: z.number().int().min(0).max(4),
  }).strict(),
  paceRecord,
  z.object({id:z.string().regex(/^solo:lab:[0-9a-f]{32}$/),value:z.boolean()}).strict(),
  careerRecord,
  z
    .object({
      id: z.string().regex(/^ticket:[a-zA-Z0-9_-]+$/),
      value: ticketStateSchema,
    })
    .strict(),
  z
    .object({ id: z.literal("personalization"), value: personalizationSchema })
    .strict(),
  z.object({ id: z.literal("name"), value: z.string().max(60) }).strict(),
  z.object({ id: z.literal("schedule"), value: scheduleSchema }).strict(),
  z.object({ id: z.literal("lastLesson"), value: id }).strict(),
  z
    .object({ id: z.literal("theme"), value: z.enum(["light", "dark"]) })
    .strict(),
  z
    .object({
      id: z
        .string()
        .regex(/^note:[a-zA-Z0-9_-]+$/)
        .max(200),
      value: z.string().max(100_000),
    })
    .strict(),
  z
    .object({
      id: z
        .string()
        .regex(/^bookmark:[a-zA-Z0-9_-]+$/)
        .max(200),
      value: z.boolean(),
    })
    .strict(),
  z
    .object({
      id: z
        .string()
        .regex(/^hint:[a-zA-Z0-9_-]+:[a-zA-Z0-9_.-]+$/)
        .max(400),
      value: z.number().int().min(0).max(4),
    })
    .strict(),
  z
    .object({
      id: z
        .string()
        .regex(/^position:[a-zA-Z0-9_-]+$/)
        .max(200),
      value: z.number().finite().nonnegative().max(Number.MAX_SAFE_INTEGER),
    })
    .strict(),
]);
const eventSchema = z
  .object({
    id,
    type: z.enum(["quiz-submitted","lab-checked"]),
    lessonId: id,
    assessmentId: id,
    occurredAt: instant,
    lessonVersion: id.optional(),
    variantId: id.optional(),
    selectedOptionIds: z
      .array(id)
      .max(100)
      .refine((ids) => new Set(ids).size === ids.length)
      .optional(),
    correct: z.boolean(),
    hintLevel: z.union([
      z.literal(0),
      z.literal(1),
      z.literal(2),
      z.literal(3),
      z.literal(4),
    ]),
    usedAI: z.boolean(),
  })
  .strict();
const quality = z.enum(["again", "hard", "good", "easy"]);
const historyItemSchema = z.object({ at: instant, quality }).strict();
const stateSchema = z
  .object({
    lastReviewedAt: instant.nullable(),
    nextReviewAt: instant,
    intervalDays: z.union([
      z.literal(1),
      z.literal(3),
      z.literal(7),
      z.literal(14),
      z.literal(30),
      z.literal(60),
    ]),
    intervalIndex: z.number().int().min(0).max(5),
    successes: z.number().int().nonnegative(),
    failures: z.number().int().nonnegative(),
    history: z.array(historyItemSchema).max(10_000),
  })
  .strict()
  .superRefine((state, ctx) => {
    const latest = Math.max(
      ...state.history.map((item) => Date.parse(item.at)),
    );
    const successes = state.history.filter(
      (item) => item.quality !== "again",
    ).length;
    const unique = new Set(
      state.history.map(
        (item) => `${new Date(item.at).toISOString()}|${item.quality}`,
      ),
    );
    const lastMatches = state.history.length
      ? state.lastReviewedAt !== null &&
        latest === Date.parse(state.lastReviewedAt)
      : state.lastReviewedAt === null && state.intervalIndex === 0;
    if (
      !lastMatches ||
      Date.parse(state.nextReviewAt) <= latest ||
      [1, 3, 7, 14, 30, 60][state.intervalIndex] !== state.intervalDays ||
      state.successes !== successes ||
      state.failures !== state.history.length - successes ||
      unique.size !== state.history.length
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Несогласованная история повторения",
      });
    }
  });
const reviewSchema = z
  .object({ id, lessonId: id, state: stateSchema })
  .strict();
export const backupSchema = z
  .object({
    format: z.literal("devops-academy"),
    version: z.literal(1),
    exportedAt: instant,
    events: z.array(eventSchema).max(100_000),
    settings: z.array(settingSchema).max(10_000),
    reviews: z.array(reviewSchema).max(10_000),
  })
  .strict();

export async function exportData() {
  return db.transaction("r", db.events, db.settings, db.reviews, async () => ({
    format: "devops-academy" as const,
    version: 1 as const,
    exportedAt: new Date().toISOString(),
    events: await db.events.toArray(),
    settings: await db.settings.toArray(),
    reviews: await db.reviews.toArray(),
  }));
}

/** Latest schedule wins; histories are a stable union. Equal timestamps retain local scheduling. */
export function mergeReview(
  local: ReviewRecord,
  incoming: ReviewRecord,
): ReviewRecord {
  if (local.lessonId !== incoming.lessonId)
    throw new Error(`Конфликт карточки: ${local.id}`);
  const reviewedAt = (state: ReviewState) =>
    state.lastReviewedAt === null
      ? -Infinity
      : Date.parse(state.lastReviewedAt);
  const latest =
    reviewedAt(incoming.state) > reviewedAt(local.state) ? incoming : local;
  const history = new Map<string, ReviewState["history"][number]>();
  for (const item of [...local.state.history, ...incoming.state.history]) {
    const normalized = { ...item, at: new Date(item.at).toISOString() };
    history.set(`${normalized.at}|${normalized.quality}`, normalized);
  }
  const combined = [...history.values()].sort(
    (a, b) => a.at.localeCompare(b.at) || a.quality.localeCompare(b.quality),
  );
  const successes = combined.filter((item) => item.quality !== "again").length;
  return {
    ...latest,
    state: {
      ...latest.state,
      successes,
      failures: combined.length - successes,
      history: combined,
    },
  };
}

export async function importData(input: unknown): Promise<number> {
  const parsed = backupSchema.safeParse(input);
  if (!parsed.success)
    throw new Error(
      `Некорректная резервная копия: ${parsed.error.issues[0]?.message ?? "ошибка схемы"}`,
    );
  const value = parsed.data;
  // Reject ambiguous duplicates before opening the transaction. Events have their own conflict check.
  for (const rows of [value.settings, value.reviews]) {
    if (new Set(rows.map((row) => row.id)).size !== rows.length)
      throw new Error("Повторяющийся ID в резервной копии");
  }
  return db.transaction("rw", db.events, db.settings, db.reviews, async () => {
    const events = mergeEvents(await db.events.toArray(), value.events);
    const settings = new Map(
      (await db.settings.toArray()).map((row) => [row.id, row]),
    );
    for (const incoming of value.settings) {
      const local = settings.get(incoming.id);
      if (!local) settings.set(incoming.id, incoming);
      else if (incoming.id.startsWith("career:")) {
        const previous=careerRecord.parse(local);
        const next=careerRecord.parse(incoming);
        if(Date.parse(next.value.updatedAt)>Date.parse(previous.value.updatedAt)) settings.set(next.id,next);
      }
      else if (incoming.id.startsWith("ticket:"))
        settings.set(incoming.id, {
          id: incoming.id,
          value: mergeTicketStates(
            ticketStateSchema.parse(local.value),
            ticketStateSchema.parse(incoming.value),
          ),
        });
      else if (
        (incoming.id.startsWith("hint:") || incoming.id.startsWith("workshop:v1:")) &&
        typeof local.value === "number" &&
        typeof incoming.value === "number"
      )
        settings.set(incoming.id, {
          id: incoming.id,
          value: Math.max(local.value, incoming.value),
        });
    }
    const reviews = new Map(
      (await db.reviews.toArray()).map((row) => [row.id, row]),
    );
    for (const incoming of value.reviews) {
      const local = reviews.get(incoming.id);
      reviews.set(incoming.id, local ? mergeReview(local, incoming) : incoming);
    }
    await db.events.bulkPut(events);
    await db.settings.bulkPut([...settings.values()]);
    await db.reviews.bulkPut([...reviews.values()]);
    return events.length;
  });
}
