import { it, expect } from "vitest";
import {
  derive,
  labsFor,
  localEvidence,
  missions,
  readBookmark,
  scenes,
  story,
  webEvidence,
  type Rows,
} from "./model";

it("keeps all consequences, pay and the offer tied to existing records", () => {
  const settings: Rows = [];
  const state = () => derive(settings, webEvidence(settings, false));
  const proof = (id: string) => ({
    id: "proof:" + id,
    value: "ok:1797664000000",
  });
  expect(state().level).toBe(0);
  expect(state().job).toBeUndefined();
  expect(state().open(scenes[0])).toBe(true);
  for (const ch of story.chapters) {
    for (const m of ch.missions) {
      const x = { id: "workshop:v1:" + m.topic, value: 3 };
      settings.push(x);
      expect(state().outcome(m.topic)).toBe("");
      x.value = 4;
    }
    expect(state().level).toBe(ch.number - 1);
    for (const l of labsFor(ch)) {
      expect(state().outcome(l.topic)).toBe("");
      settings.push(proof(l.id));
    }
    expect(state().level).toBe(Math.min(6, ch.number));
  }
  expect(state().open(story.epilogue[0])).toBe(false);
  settings.push(proof("portfolio"), proof("jr-network"));
  expect(derive(settings, webEvidence(settings, true)).level).toBe(6);
  settings.push(proof("jr-infra"));
  expect(state().level).toBe(6);
  const twice = [...settings, ...settings];
  const final = derive(twice, webEvidence(twice, true));
  expect([final.done.size, final.labs.size, final.level]).toEqual([42, 20, 7]);
  expect(final.job.rate).toBe("96 000 ₽");
  expect(scenes.every(final.open)).toBe(true);
  expect(missions.every((m) => final.outcome(m.topic))).toBe(true);
});
it("distinguishes an unsuccessful attempt, the wrong lesson and a real event shape", () => {
  const row = {
    type: "lab-checked",
    lessonVersion: "1.0.0",
    lessonId: "first-day-finale",
    assessmentId: "first-day-files",
    correct: true,
    occurredAt: "2026-12-19T13:00:00Z",
  };
  const lessons = { "first-day-files": "first-day-finale" };
  const invalid = [
    { ...row, correct: false },
    { ...row, lessonId: "unknown" },
    { ...row, type: "quiz-submitted" },
  ];
  expect(localEvidence([], invalid, lessons, true).labs.size).toBe(0);
  expect(
    webEvidence([{ id: "proof:first-day-files", value: "ok:broken" }], false)
      .labs.size,
  ).toBe(0);
  const rows: Rows = missions.map((m) => ({
    id: "workshop:v1:" + m.topic,
    value: 4,
  }));
  const valid = localEvidence(rows, [...invalid, row, row], lessons, true);
  expect(derive(rows, valid).level).toBe(1);
  expect(valid.labs.size).toBe(1);
  expect(derive(rows, valid).outcome("backup")).toBe("");
});
it("a malformed, future or award-bearing bookmark cannot grant any progress", () => {
  for (const value of [
    "?",
    "null",
    '{"version":2,"scene":"3-start"}',
    '{"version":1,"scene":"3-start","level":7}',
  ])
    expect(readBookmark(value)).toBeUndefined();
  const end = readBookmark(JSON.stringify({ version: 1, scene: "44-end" }))!;
  expect(derive([], webEvidence([], false)).open(end)).toBe(false);
});
