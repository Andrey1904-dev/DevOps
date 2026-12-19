import { z } from "zod";
import topics from "../../../content/service-route.json";
import lessons from "../../../content/lessons/index.json";
import {
  modeKey,
  bookmarkKey,
  readBookmark,
  scenes,
} from "../../../../packages/nexus-r1/model";
import { profileKey } from "../../../../packages/nexus-r1/profileKeys";
import { type Academy, db, guestDb } from "./storage";
import { account, cloud } from "./session";
import { taskIds, packet, inspect, type Packet } from "./receipts";

const topicIds = new Set(topics.map((t) => t.id));
const visits = new Set([...topicIds, ...lessons.map((l) => "lesson-" + l.id)]);
const quizzes = new Map(
  lessons.flatMap((l) => l.practiceTasks.map((t) => [t.id, l.id] as const)),
);
const trailKey = "workshop-trail:v1";
const stepKey = (id: string) => "workshop:v1:" + id;
const allowed = (s: Set<string>) => z.string().refine((v) => s.has(v));
export const schema = z.strictObject({
  version: z.literal(1),
  steps: z.record(allowed(topicIds), z.number().int().min(0).max(4)),
  quizzes: z
    .array(
      z.tuple([z.string().refine((id) => quizzes.has(id)), z.iso.datetime()]),
    )
    .max(quizzes.size),
  trail: z.array(allowed(visits)).max(100),
  mode: z.enum(["plain", "story"]).nullable(),
  scene: z
    .string()
    .refine((id) => scenes.some((s) => s.id === id))
    .nullable(),
  receipts: z.record(allowed(taskIds), packet),
});
export type Snapshot = z.infer<typeof schema>;
function read(k: string, guest: boolean) {
  try {
    return localStorage.getItem(guest ? k : profileKey(k));
  } catch {
    return null;
  }
}
export async function snapshot(source: Academy) {
  const guest = source === guestDb;
  const [rows, events] = await source.transaction(
    "r",
    source.settings,
    source.events,
    () => Promise.all([source.settings.toArray(), source.events.toArray()]),
  );
  const values = new Map(rows.map((r) => [r.id, r.value]));
  const receipts: Record<string, Packet> = {};
  for (const task of taskIds) {
    const raw = values.get("signed:" + task);
    if (!raw) continue;
    const { receipt, issued, digest } = await inspect(task, raw);
    if (
      values.get("proof:" + task) === "ok:" + issued &&
      values.get("used:" + digest) === true
    )
      receipts[task] = receipt;
  }
  const mode = read(modeKey, guest);
  const trail = values.get(trailKey);
  return schema.parse({
    version: 1,
    steps: Object.fromEntries(
      [...topicIds]
        .filter((id) => values.has(stepKey(id)))
        .map((id) => [id, values.get(stepKey(id))]),
    ),
    quizzes: events
      .filter(
        (e) =>
          e.correct === true &&
          e.type === "quiz-submitted" &&
          quizzes.get(e.assessmentId) === e.lessonId,
      )
      .map((e) => [e.assessmentId, e.occurredAt]),
    trail: Array.isArray(trail)
      ? trail.filter((id) => visits.has(id)).slice(0, 100)
      : [],
    mode: mode === "story" || mode === "plain" ? mode : null,
    scene: readBookmark(read(bookmarkKey, guest))?.id ?? null,
    receipts,
  });
}
// Merge monotonically. A receiver must still validate each signed record with
// its independently retained fingerprint before it enters the proof store.
export function combine(preferred: Snapshot, other: Snapshot): Snapshot {
  const steps = { ...other.steps };
  for (const [k, v] of Object.entries(preferred.steps))
    steps[k] = Math.max(v, steps[k] ?? 0);
  return schema.parse({
    version: 1,
    steps,
    quizzes: [...new Map([...other.quizzes, ...preferred.quizzes])],
    trail: [...new Set([...preferred.trail, ...other.trail])].slice(0, 100),
    scene: preferred.scene ?? other.scene,
    mode: preferred.mode ?? other.mode,
    receipts: { ...other.receipts, ...preferred.receipts },
  });
}
export async function restore(progress: Snapshot, navigation: boolean) {
  const s = schema.parse(progress);
  await db.transaction("rw", db.settings, db.events, async () => {
    for (const [topic, value] of Object.entries(s.steps)) {
      const id = stepKey(topic);
      if (Number((await db.settings.get(id))?.value ?? 0) < value)
        await db.settings.put({ id, value });
    }
    for (const [assessmentId, occurredAt] of s.quizzes) {
      if (!(await db.events.get(assessmentId))?.correct)
        await db.events.put({
          assessmentId,
          lessonId: quizzes.get(assessmentId)!,
          type: "quiz-submitted",
          correct: true,
          occurredAt,
        });
    }
    const current = (await db.settings.get(trailKey))?.value;
    const prior = Array.isArray(current)
      ? current.filter((id) => visits.has(id))
      : [];
    const order = navigation ? [...s.trail, ...prior] : [...prior, ...s.trail];
    await db.settings.put({
      id: trailKey,
      value: [...new Set(order)].slice(0, 100),
    });
  });
  if (navigation) {
    if (s.mode) localStorage.setItem(profileKey(modeKey), s.mode);
    if (s.scene)
      localStorage.setItem(
        profileKey(bookmarkKey),
        JSON.stringify({ version: 1, scene: s.scene }),
      );
  }
}
const table = "academy_pages_progress";
async function authenticated() {
  if (
    !cloud ||
    !account ||
    (await cloud.auth.getUser()).data.user?.id !== account.id
  )
    throw Error();
  return { table: cloud.from(table), id: account.id };
}
export async function remote() {
  const { table, id } = await authenticated();
  const { data, error } = await table
    .select("revision,snapshot")
    .eq("user_id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const s = schema.parse(data.snapshot);
  for (const [task, receipt] of Object.entries(s.receipts))
    await inspect(task, receipt);
  return {
    revision: z.number().int().positive().parse(data.revision),
    snapshot: s,
  };
}
export async function upload() {
  const old = await remote();
  const local = await snapshot(db);
  const { table, id } = await authenticated();
  const row = { snapshot: old ? combine(local, old.snapshot) : local };
  const response = await (
    old
      ? table.update(row).eq("user_id", id).eq("revision", old.revision)
      : table.insert(row)
  )
    .select("revision")
    .maybeSingle();
  if (response.error || !response.data) throw Error("conflict");
}
