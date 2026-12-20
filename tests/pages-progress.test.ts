// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { expect, it, vi } from "vitest";
import {
  schema,
  snapshot,
  restore,
  combine,
} from "../browser-release/apps/web/src/progress";
import { guestDb as db } from "../browser-release/apps/web/src/storage";
import { loginEmail } from "../browser-release/apps/web/src/session";
vi.mock("@supabase/supabase-js", () => ({ createClient: () => null }));

it("uses the same lowercase ASCII namespace as the Pages policy", () => {
  expect(loginEmail("  First_User3 ")).toBe(
    "first_user3@nexus-academy.invalid",
  );
  for (const login of [
    "_me",
    "ab",
    "a@b",
    "почта",
    "first user",
    "first-user",
    "a".repeat(33),
  ])
    expect(() => loginEmail(login)).toThrow();
});
it("exports only learning steps, never private notes, bare acceptances or unpublished attempts", async () => {
  const step = "workshop:v1:fact";
  await db.settings.bulkPut([
    { id: step, value: 3 },
    { id: "workshop-trail:v1", value: ["fact", "private"] },
    { id: "note:nexus-defense-v1", value: "private" },
    { id: "proof:portfolio", value: "ok:1797664000000" },
    { id: "proof:site-recovery", value: "private" },
    { id: "used:private", value: true },
  ]);
  const before = await snapshot(db);
  expect(before).toEqual({
    version: 1,
    mode: null,
    scene: null,
    steps: { fact: 3 },
    trail: ["fact"],
    quizzes: [],
    receipts: {},
  });
  const next = {
    ...before,
    steps: { fact: 1, resources: 2 },
    trail: ["resources"],
    mode: "plain" as const,
  };
  expect(combine(next, before).steps).toEqual({ fact: 3, resources: 2 });
  for (const invalid of [
    { proof: "ok:1797664000000" },
    { defense: true },
    { steps: { fact: 5 } },
    { steps: { other: 4 } },
    { receipts: { portfolio: true } },
    { scene: "unknown" },
  ]) {
    expect(schema.safeParse({ ...before, ...invalid }).success).toBe(false);
  }
  await restore(next, () => false);
  await restore(next, () => false);
  expect((await db.settings.get(step))?.value).toBe(3);
  expect((await db.settings.get("note:nexus-defense-v1"))?.value).toBe(
    "private",
  );
  expect((await snapshot(db)).trail).toEqual(["fact", "resources"]);
  expect((await snapshot(db)).mode).toBeNull();
});

it("restores v1 plain and scene without losing local proof, quiz or later mission step", async () => {
  const {bookmarkKey, modeKey, readBookmark} = await import("../packages/nexus-r1/model");
  const {profileKey,useProfileKeys} = await import("../packages/nexus-r1/profileKeys");
  const old = schema.parse({version:1,mode:"plain",scene:"4-in",steps:{fact:4,resources:2},trail:["resources"],quizzes:[["it-basics-ticket","2026-12-01T10:00:00.000Z"]],receipts:{}});
  localStorage.setItem(modeKey,"plain");
  localStorage.setItem(bookmarkKey,JSON.stringify({version:1,scene:"3-start"}));
  await db.settings.put({id:"proof:first-day-files",value:"ok:1797664000000"});
  useProfileKeys("test-account");
  try {
    await restore(old, () => true);
    await restore({...old,steps:{fact:1}}, () => true);
    expect(readBookmark(localStorage.getItem(profileKey(bookmarkKey)))?.id).toBe("4-in");
    expect(readBookmark(localStorage.getItem(bookmarkKey))?.id).toBe("3-start");
    expect((await db.events.get("it-basics-ticket"))?.correct).toBe(true);
    for(const [id,value] of Object.entries({"proof:first-day-files":"ok:1797664000000","workshop:v1:fact":4,"workshop:v1:resources":2}))
      expect((await db.settings.get(id))?.value).toBe(value);
  } finally {localStorage.clear()}
});
