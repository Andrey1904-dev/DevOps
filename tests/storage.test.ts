import "fake-indexeddb/auto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db, exportData, importData } from "../apps/web/src/storage";
import {
  createReview,
  scheduleReview,
  type LearningEvent,
} from "../packages/domain/src";

const event = (id = "attempt-1"): LearningEvent => ({
  id,
  type: "quiz-submitted",
  lessonId: "intro-it",
  assessmentId: "intro-check",
  occurredAt: "2026-11-30T10:00:00Z",
  correct: true,
  hintLevel: 0,
  usedAI: false,
});
const review = (at = "2026-11-30T10:00:00Z") => ({
  id: "intro-review",
  lessonId: "intro-it",
  state: scheduleReview(undefined, "good", at),
});
const backup = () => ({
  format: "devops-academy",
  version: 1,
  exportedAt: "2026-12-01T10:00:00Z",
  events: [event()],
  settings: [
    { id: "name", value: "Андрей" },
    { id: "note:intro-it", value: "Моя заметка" },
    { id: "bookmark:intro-it", value: true },
    {
      id: "schedule",
      value: {
        cycleStart: "2026-11-30",
        timezone: "Asia/Yekaterinburg",
        workMinutes: 90,
        offMinutes: 180,
      },
    },
  ],
  reviews: [review()],
});

beforeEach(async () => {
  await db.transaction("rw", db.events, db.settings, db.reviews, async () => {
    await db.events.clear();
    await db.settings.clear();
    await db.reviews.clear();
  });
});
afterAll(() => db.close());

describe("transactional full backup restoration", () => {
  it("restores events, notes, bookmarks, schedule and reviews into an empty database", async () => {
    expect(await importData(backup())).toBe(1);
    expect(await db.settings.get("note:intro-it")).toMatchObject({
      value: "Моя заметка",
    });
    expect(await db.settings.get("bookmark:intro-it")).toMatchObject({
      value: true,
    });
    expect(await db.settings.get("schedule")).toMatchObject({
      value: { timezone: "Asia/Yekaterinburg" },
    });
    expect(await db.reviews.get("intro-review")).toEqual(review());
    const exported = await exportData();
    expect(exported.events).toEqual([event()]);
    expect(exported.settings).toHaveLength(4);
    expect(exported.reviews).toHaveLength(1);
    await importData(exported);
    expect(await db.events.count()).toBe(1);
  });
  it("roundtrips initial cards, answer evidence and persisted hint disclosure", async () => {
    const data = {
      ...backup(),
      events: [
        { ...event(), lessonVersion: "1.0.0", selectedOptionIds: ["answer-a"] },
      ],
      settings: [{ id: "hint:intro-check:1.0.0", value: 4 }],
      reviews: [{ ...review(), state: createReview("2026-11-30T10:00:00Z") }],
    };
    await importData(data);
    const restored = await exportData();
    expect(restored.events[0]).toMatchObject({
      lessonVersion: "1.0.0",
      selectedOptionIds: ["answer-a"],
    });
    expect(restored.settings).toEqual(data.settings);
    expect(restored.reviews[0]?.state).toMatchObject({
      lastReviewedAt: null,
      successes: 0,
      failures: 0,
      history: [],
    });
    await importData(restored);
    expect(await db.reviews.count()).toBe(1);
    await expect(
      importData({
        ...data,
        settings: [{ id: "hint:intro-check:1.0.0", value: 5 }],
      }),
    ).rejects.toThrow();
  });
  it("never replaces real review evidence with an unreviewed initial card", async () => {
    const actual = review();
    await db.reviews.put(actual);
    await importData({
      ...backup(),
      reviews: [{ ...actual, state: createReview("2026-12-05T10:00:00Z") }],
    });
    expect((await db.reviews.get(actual.id))?.state).toEqual({
      ...actual.state,
      history: actual.state.history.map((item) => ({
        ...item,
        at: new Date(item.at).toISOString(),
      })),
    });
  });
  it("roundtrips reading positions and rejects invalid position values", async () => {
    await db.settings.put({ id: "position:intro-it", value: 482.5 });
    const exported = await exportData();
    await db.settings.clear();
    await importData(exported);
    expect(await db.settings.get("position:intro-it")).toEqual({
      id: "position:intro-it",
      value: 482.5,
    });
    for (const value of [-1, "482", Infinity, NaN]) {
      await expect(
        importData({
          ...backup(),
          settings: [{ id: "position:intro-it", value }],
        }),
      ).rejects.toThrow();
    }
    expect(await db.settings.get("position:intro-it")).toEqual({
      id: "position:intro-it",
      value: 482.5,
    });
  });
  it("preserves existing settings and adds missing records without deletion", async () => {
    await db.settings.bulkPut([
      { id: "name", value: "Локальное имя" },
      { id: "note:intro-it", value: "Свежая заметка" },
      { id: "note:other", value: "Другая заметка" },
    ]);
    await db.events.add(event("local-only"));
    await importData(backup());
    expect(await db.settings.get("name")).toMatchObject({
      value: "Локальное имя",
    });
    expect(await db.settings.get("note:intro-it")).toMatchObject({
      value: "Свежая заметка",
    });
    expect(await db.settings.get("note:other")).toMatchObject({
      value: "Другая заметка",
    });
    expect(await db.events.count()).toBe(2);
  });
  it("merges histories once and preserves the newer local review schedule", async () => {
    const old = review();
    const local = {
      ...old,
      state: scheduleReview(old.state, "good", "2026-12-02T10:00:00Z"),
    };
    const incoming = {
      ...old,
      state: scheduleReview(old.state, "again", "2026-12-01T10:00:00Z"),
    };
    await db.reviews.put(local);
    const data = { ...backup(), reviews: [incoming] };
    await importData(data);
    await importData(data);
    const result = await db.reviews.get(old.id);
    expect(result?.state).toMatchObject({
      nextReviewAt: local.state.nextReviewAt,
      intervalDays: 3,
      successes: 2,
      failures: 1,
    });
    expect(result?.state.history).toHaveLength(3);
    expect(result?.state.history.map((item) => item.at)).toEqual([
      "2026-11-30T10:00:00.000Z",
      "2026-12-01T10:00:00.000Z",
      "2026-12-02T10:00:00.000Z",
    ]);
  });
  it("imports the newer remote schedule while retaining local-only history", async () => {
    const local = review();
    await db.reviews.put(local);
    const incoming = review("2026-12-04T10:00:00Z");
    await importData({ ...backup(), reviews: [incoming] });
    expect((await db.reviews.get(local.id))?.state).toMatchObject({
      lastReviewedAt: incoming.state.lastReviewedAt,
      nextReviewAt: incoming.state.nextReviewAt,
      successes: 2,
    });
  });
  it("rejects event identity conflicts without partial changes", async () => {
    await db.events.add(event());
    const before = await exportData();
    await expect(
      importData({ ...backup(), events: [{ ...event(), correct: false }] }),
    ).rejects.toThrow("Конфликт события");
    expect((await exportData()).events).toEqual(before.events);
    expect(await db.settings.count()).toBe(0);
    expect(await db.reviews.count()).toBe(0);
  });
  it("rolls back writes to all stores when a later IndexedDB write fails", async () => {
    const fail = () => {
      throw new Error("simulated storage failure");
    };
    db.reviews.hook("creating", fail);
    try {
      await expect(importData(backup())).rejects.toThrow(
        "simulated storage failure",
      );
    } finally {
      db.reviews.hook("creating").unsubscribe(fail);
    }
    expect(await db.events.count()).toBe(0);
    expect(await db.settings.count()).toBe(0);
    expect(await db.reviews.count()).toBe(0);
  });
  it("rejects malformed nested settings, review state, unsupported keys and duplicate records", async () => {
    const invalid: unknown[] = [
      {
        ...backup(),
        settings: [{ id: "schedule", value: { cycleStart: "2026-02-30" } }],
      },
      {
        ...backup(),
        settings: [
          {
            id: "schedule",
            value: { cycleStart: "2026-11-30", timezone: "invalid" },
          },
        ],
      },
      { ...backup(), settings: [{ id: "name", value: { injected: true } }] },
      { ...backup(), settings: [{ id: "__proto__", value: "attack" }] },
      {
        ...backup(),
        reviews: [
          { ...review(), state: { ...review().state, intervalDays: 999 } },
        ],
      },
      {
        ...backup(),
        reviews: [
          { ...review(), state: { ...review().state, successes: 500 } },
        ],
      },
      {
        ...backup(),
        settings: [
          { id: "name", value: "a" },
          { id: "name", value: "b" },
        ],
      },
      { ...backup(), events: [{ ...event(), correct: "true" }] },
    ];
    for (const input of invalid)
      await expect(importData(input)).rejects.toThrow();
    expect(await db.events.count()).toBe(0);
    expect(await db.settings.count()).toBe(0);
    expect(await db.reviews.count()).toBe(0);
  });
});

it("round-trips the interest profile and themed attempt without changing the evidence", async () => {
  const { defaultPersonalization } =
    await import("../packages/domain/src/personalization");
  const base = backup();
  const value = {
    ...base,
    events: [{ ...base.events[0], variantId: "it-basics-ticket-cars-v1" }],
    settings: [
      ...base.settings,
      { id: "personalization", value: defaultPersonalization },
    ],
  };
  await importData(value);
  const exported = await exportData();
  expect(
    exported.settings.find((s) => s.id === "personalization")?.value,
  ).toEqual(defaultPersonalization);
  expect(exported.events[0].variantId).toBe("it-basics-ticket-cars-v1");
  expect((await db.events.toArray())[0].correct).toBe(true);
});

it("never reduces disclosed help when merging a backup from another context/device", async () => {
  const key = "hint:intro-check:1.0.0";
  await db.settings.put({ id: key, value: 1 });
  await importData({ ...backup(), settings: [{ id: key, value: 4 }] });
  expect((await db.settings.get(key))?.value).toBe(4);
  await importData({ ...backup(), settings: [{ id: key, value: 0 }] });
  expect((await db.settings.get(key))?.value).toBe(4);
});
it("rejects an invalid interest profile before changing history", async () => {
  await expect(
    importData({
      ...backup(),
      settings: [{ id: "personalization", value: { humor: "invented" } }],
    }),
  ).rejects.toThrow("Некорректная резервная копия");
  expect(await db.events.count()).toBe(0);
  expect(await db.settings.count()).toBe(0);
});

it("restores ticket history without losing observations or duplicating retries", async () => {
  const { recordTicketAction, initialTicket } =
    await import("../packages/domain/src/tickets");
  const started = recordTicketAction(initialTicket, {
    id: "ticket-start",
    at: "2026-11-30T10:00:00.000Z",
    type: "started",
    text: "В работе",
  });
  await db.settings.put({ id: "ticket:it-basics", value: started });
  const extended = recordTicketAction(started, {
    id: "ticket-note",
    at: "2026-11-30T11:00:00.000Z",
    type: "observation",
    text: "Факты записаны",
  });
  await importData({
    ...backup(),
    settings: [{ id: "ticket:it-basics", value: extended }],
  });
  await importData({
    ...backup(),
    settings: [{ id: "ticket:it-basics", value: extended }],
  });
  expect((await db.settings.get("ticket:it-basics"))?.value).toEqual(extended);
});

it("restores career drafts and applications without replacing a newer local edit", async () => {
  const resume = {id:"career:resume:sysadmin",value:{text:"Проверил восстановление",updatedAt:"2026-12-01T10:00:00Z"}};
  const application = {id:"career:application:eed91c2c-c628-4df5-b503-ef2a00e1d96b",value:{company:"Учебная заявка",position:"Системный администратор",source:"Личная запись",date:"2026-12-01",region:"",pay:"",requirements:"Linux",status:"Выбрана",updatedAt:"2026-12-01T10:00:00Z"}};
  await db.settings.bulkPut([resume,application]);
  const snapshot = await exportData();
  await db.settings.clear();
  await db.settings.put({...resume,value:{...resume.value,text:"Поздняя правка",updatedAt:"2026-12-01T11:00:00Z"}});
  await importData(snapshot);
  expect(await db.settings.get(application.id)).toEqual(application);
  expect((await db.settings.get(resume.id))?.value).toMatchObject({text:"Поздняя правка"});
});

it("restores workshop steps without downgrading an exam or counting it as XP", async () => {
  const id = "workshop:v1:logs";
  await db.settings.put({id,value:2});
  const old = await exportData();
  await db.settings.put({id,value:3});
  await importData(old);
  expect((await db.settings.get(id))?.value).toBe(3);
  const recent = await exportData();
  await db.settings.delete(id);
  await importData(recent);
  expect((await db.settings.get(id))?.value).toBe(3);
  expect(await db.events.count()).toBe(0);
  await expect(importData({...recent,settings:[{id,value:5}]})).rejects.toThrow();
});
