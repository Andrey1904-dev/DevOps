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
import { account, accountClient } from "./session";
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
export async function restore(progress: Snapshot, navigation: () => boolean) {
  const s = schema.parse(progress);
  for (const [task, value] of Object.entries(s.receipts))
    await db.settings.put({ id: "pending-receipt:" + task, value });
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
    const order = navigation()
      ? [...s.trail, ...prior]
      : [...prior, ...s.trail];
    await db.settings.put({
      id: trailKey,
      value: [...new Set(order)].slice(0, 100),
    });
  });
  if (navigation()) {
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
  const scoped = await accountClient();
  if (!account || !active()) throw Error();
  return { table: scoped.from(table), id: account.id };
}
export async function remote() {
  const { table, id } = await authenticated();
  const { data, error } = await table
    .select("revision,snapshot")
    .eq("user_id", id)
    .abortSignal(AbortSignal.timeout(9000))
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
async function save(old: Awaited<ReturnType<typeof remote>>, value: Snapshot) {
  const { table, id } = await authenticated();
  const row = { snapshot: value };
  const response = await (
    old
      ? table.update(row).eq("user_id", id).eq("revision", old.revision)
      : table.insert(row)
  )
    .select("revision")
    .abortSignal(AbortSignal.timeout(9000))
    .maybeSingle();
  if (response.error && response.error.code !== "23505") throw response.error;
  return response.data?.revision as number | undefined;
}

import { useSyncExternalStore } from "react";
import type { QueryClient } from "@tanstack/react-query";
import { active } from "./session";
let status = "Сохраняем";
const listeners = new Set<() => void>();
function report(text: string) {
  status = text;
  listeners.forEach((f) => f());
}
export function useSyncStatus() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => status,
  );
}
const offline = "Нет сети — сохраним при подключении";
const key = () => profileKey("nexus:pending");
const rev = () => profileKey("nexus:revision");
let scheduled = 0,
  client: QueryClient,
  running: Promise<void> | undefined,
  again = false;
export function changed(visit?: string, scene?: string) {
  if (!account || !active()) return;
  try {
    if (visit || scene)
      localStorage.setItem(
        key(),
        JSON.stringify({
          visit,
          scene,
          base: Number(localStorage.getItem(rev())),
          nonce: crypto.randomUUID(),
        }),
      );
    report(navigator.onLine ? "Сохраняем" : offline);
    clearTimeout(scheduled);
    scheduled = window.setTimeout(() => void sync(), 120);
  } catch {
    report("Не удалось записать шаг на устройстве");
  }
}
function comparable(s: Snapshot) {
  return JSON.stringify([
    Object.entries(s.steps).sort(),
    s.quizzes.slice().sort(),
    s.trail,
    s.mode,
    s.scene,
    Object.entries(s.receipts)
      .sort()
      .map(([k, r]) => [k, packet.parse(r)]),
  ]);
}
async function reconcile() {
  for (let n = 0; n < 3; n++) {
    if (!active()) return;
    const old = await remote();
    if (!active()) return;
    const token = localStorage.getItem(key());
    const pending = token ? JSON.parse(token) : null;
    const local = await snapshot(db);
    if (!active() || token !== localStorage.getItem(key())) continue;
    const isNew = !!pending && pending.base === (old?.revision ?? 0);
    // A stale device cannot date an offline bookmark against a newer server revision.
    const merged = old ? combine(old.snapshot, local) : local;
    if (isNew) {
      if (pending.visit)
        merged.trail = [
          pending.visit,
          ...merged.trail.filter((t) => t !== pending.visit),
        ].slice(0, 100);
      merged.scene = pending.scene ?? null;
      if (pending.scene) merged.mode = "story";
    } else if (old) merged.scene = old.snapshot.scene;
    const valid = schema.parse(merged);
    const meaningful =
      valid.scene ||
      valid.trail.length ||
      valid.quizzes.length ||
      Object.keys(valid.steps).length ||
      Object.keys(valid.receipts).length;
    let revision = old?.revision ?? 0;
    let committed = false;
    if (
      meaningful &&
      (!old || comparable(valid) !== comparable(old.snapshot))
    ) {
      const updated = await save(old, valid);
      if (!updated) continue;
      revision = updated;
      committed = true;
    }
    if (!active()) return;
    const same = () => active() && localStorage.getItem(key()) === token;
    if (!same()) {
      // A newer local action arrived while our own CAS was in flight.
      const newer = localStorage.getItem(key());
      if (committed && newer) {
        const next = JSON.parse(newer);
        if (next.base === (old?.revision ?? 0))
          localStorage.setItem(
            key(),
            JSON.stringify({ ...next, base: revision }),
          );
      }
      continue;
    }
    const previous = Number(localStorage.getItem(rev()));
    if (
      previous !== revision ||
      token ||
      comparable(local) !== comparable(valid)
    ) {
      await restore(valid, same);
      if (!same()) continue;
      if (!valid.scene) localStorage.removeItem(profileKey("nexus:reading"));
      else if (
        valid.mode !== "plain" &&
        (previous !== revision || pending?.scene)
      )
        localStorage.setItem(profileKey("nexus:reading"), valid.scene);
      localStorage.setItem(rev(), String(revision));
      localStorage.removeItem(key());
      await client.invalidateQueries({
        predicate: (q) =>
          [
            "workshop",
            "events",
            "answer",
            "nexus-r1",
            "pending-receipt",
          ].includes(String(q.queryKey[0])),
      });
    }
    report(navigator.onLine ? "Сохранено" : offline);
    return;
  }
  throw Error("revision");
}
export function sync(): Promise<void> {
  if (!account || !active()) return Promise.resolve();
  if (!navigator.onLine) {
    report(offline);
    return Promise.resolve();
  }
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      try {
        if (navigator.locks)
          await navigator.locks.request(profileKey("nexus-sync"), reconcile);
        else await reconcile();
      } catch {
        report(
          navigator.onLine
            ? "Синхронизация не удалась. Прогресс на устройстве, повторим автоматически."
            : offline,
        );
      }
    } while (again && active() && navigator.onLine);
  })().finally(() => {
    running = undefined;
  });
  return running;
}
export async function startSync(c: QueryClient) {
  if (!account) return;
  client = c;
  window.addEventListener("nexus:scene", (e) =>
    changed(undefined, (e as CustomEvent<string>).detail),
  );
  window.addEventListener("online", () => void sync());
  window.addEventListener("offline", () => report(offline));
  window.addEventListener("focus", () => void sync());
  window.addEventListener("storage", (e) => {
    if (e.key === rev()) void client.invalidateQueries();
  });
  window.setInterval(() => {
    if (!document.hidden) void sync();
  }, 60000);
  await Promise.race([
    sync(),
    new Promise((resolve) => setTimeout(resolve, 5000)),
  ]);
}
