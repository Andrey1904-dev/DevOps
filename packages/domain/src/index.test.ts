import { describe, expect, it } from "vitest";
import {
  createReview,
  dateInTimezone,
  dayPlan,
  deriveProgress,
  levelForXP,
  mergeEvents,
  requiredXP,
  scheduleReview,
  type LearningEvent,
} from "./index";

const attempt = (overrides: Partial<LearningEvent> = {}): LearningEvent => ({
  id: "a",
  type: "quiz-submitted",
  lessonId: "intro-it",
  assessmentId: "intro-it-check",
  occurredAt: "2026-11-30T10:00:00Z",
  correct: true,
  hintLevel: 0,
  usedAI: false,
  ...overrides,
});

describe("XP and attempt history", () => {
  it("awards one practical credit for repeated site recovery checks", () => {
    const first = attempt({
      id: "recovery-a",
      type: "lab-checked",
      lessonId: "site-recovery",
      assessmentId: "site-recovery",
    });
    const second = { ...first, id: "recovery-b" };
    const once = deriveProgress([first]);
    const repeated = deriveProgress([first, second]);
    expect(repeated.xp).toBe(once.xp);
    expect(repeated.practicalLessonIds).toEqual(["site-recovery"]);
  });
  it("starts at level one and respects exact boundaries", () => {
    expect(requiredXP(1)).toBe(0);
    expect(requiredXP(3)).toBe(282);
    expect(levelForXP(99)).toBe(1);
    expect(levelForXP(100)).toBe(2);
    expect(levelForXP(281)).toBe(2);
    expect(levelForXP(282)).toBe(3);
  });
  it("does not award unsuccessful attempts or page views", () => {
    expect(deriveProgress([]).xp).toBe(0);
    expect(deriveProgress([attempt({ correct: false })]).xp).toBe(0);
  });
  it("retains attempts but awards a lesson only once across assessment revisions", () => {
    const events = [
      attempt(),
      attempt(),
      attempt({ id: "b" }),
      attempt({ id: "c", assessmentId: "intro-it-v2" }),
    ];
    expect(deriveProgress(events)).toMatchObject({
      xp: 10,
      attempts: 3,
      theoryLessonIds: ["intro-it"],
    });
  });
  it("does not label an assisted answer independent", () => {
    expect(
      deriveProgress([attempt({ hintLevel: 4 })]).independentLessonIds,
    ).toEqual([]);
    expect(
      deriveProgress([attempt({ usedAI: true })]).independentLessonIds,
    ).toEqual([]);
  });
  it("preserves version and selected answers and detects evidence changes", () => {
    const original = attempt({
      lessonVersion: "1.0.0",
      selectedOptionIds: ["a", "b"],
    });
    expect(
      mergeEvents([original], [{ ...original, selectedOptionIds: ["b", "a"] }]),
    ).toHaveLength(1);
    expect(() =>
      mergeEvents([original], [{ ...original, lessonVersion: "2.0.0" }]),
    ).toThrow("Конфликт");
    expect(() =>
      mergeEvents([original], [{ ...original, selectedOptionIds: ["a"] }]),
    ).toThrow("Конфликт");
    expect(() =>
      mergeEvents([], [attempt({ selectedOptionIds: ["a", "a"] })]),
    ).toThrow();
  });
  it("merges offline attempts without overwriting an identity conflict", () => {
    expect(
      mergeEvents(
        [attempt()],
        [attempt(), attempt({ id: "b", correct: false })],
      ),
    ).toHaveLength(2);
    expect(() =>
      mergeEvents([attempt()], [attempt({ correct: false })]),
    ).toThrow("Конфликт");
  });
  it("rejects malformed imports", () => {
    expect(() =>
      deriveProgress([attempt({ correct: "yes" as unknown as boolean })]),
    ).toThrow();
    expect(() => requiredXP(0)).toThrow();
    expect(() => levelForXP(-1)).toThrow();
  });
});

describe("spaced review", () => {
  it("initializes a due card without inventing a successful review", () => {
    const card = createReview("2026-11-30T10:00:00Z");
    expect(card).toMatchObject({
      lastReviewedAt: null,
      nextReviewAt: "2026-12-01T10:00:00.000Z",
      successes: 0,
      failures: 0,
      history: [],
    });
    const reviewed = scheduleReview(card, "again", card.nextReviewAt);
    expect(reviewed).toMatchObject({
      successes: 0,
      failures: 1,
      lastReviewedAt: card.nextReviewAt,
    });
    expect(reviewed.history).toHaveLength(1);
    expect(scheduleReview(card, "good", card.nextReviewAt).successes).toBe(1);
    expect(() => createReview("invalid")).toThrow();
  });
  it("uses configured intervals and shrinks the interval after failure", () => {
    let state = scheduleReview(undefined, "good", "2026-11-30T10:00:00Z");
    expect(state.intervalDays).toBe(1);
    expect(state.nextReviewAt).toBe("2026-12-01T10:00:00.000Z");
    state = scheduleReview(state, "good", state.nextReviewAt);
    expect(state.intervalDays).toBe(3);
    state = scheduleReview(state, "again", state.nextReviewAt);
    expect(state.intervalDays).toBe(1);
    expect(state).toMatchObject({ successes: 2, failures: 1 });
    expect(state.history).toHaveLength(3);
  });
  it("caps growing intervals", () => {
    let state = scheduleReview(undefined, "easy", "2026-11-30T10:00:00Z");
    for (let i = 0; i < 10; i++)
      state = scheduleReview(state, "easy", state.nextReviewAt);
    expect(state.intervalDays).toBe(60);
  });
});

describe("2/2 planning", () => {
  const schedule = { cycleStart: "2026-11-30", timezone: "Asia/Yekaterinburg" };
  it("follows the cycle including dates preceding its start", () => {
    expect(
      [
        "2026-11-30",
        "2026-12-01",
        "2026-12-02",
        "2026-12-03",
        "2026-12-04",
      ].map((day) => dayPlan(day, schedule).isWorkDay),
    ).toEqual([true, true, false, false, true]);
    expect(dayPlan("2026-11-29", schedule)).toMatchObject({
      isWorkDay: false,
      minutes: 180,
    });
  });
  it("uses the user timezone at midnight boundaries", () => {
    expect(dateInTimezone("2026-11-30T20:00:00Z")).toBe("2026-12-01");
    expect(dayPlan("2026-12-01T20:00:00Z", schedule).isWorkDay).toBe(false);
  });
  it("supports a break without erasing progress or imposing a penalty", () => {
    expect(
      dayPlan("2026-11-30", { ...schedule, overrides: { "2026-11-30": 0 } })
        .minutes,
    ).toBe(0);
  });
  it("rejects invalid calendar dates and loads", () => {
    expect(() => dayPlan("2026-02-30", schedule)).toThrow();
    expect(() =>
      dayPlan("2026-11-30", { ...schedule, workMinutes: -1 }),
    ).toThrow();
  });
});

it("requires every current assessment for theory completion while preserving earned XP on content extension", () => {
  const event: LearningEvent = {
    id: "multi1",
    type: "quiz-submitted",
    lessonId: "multi",
    assessmentId: "one",
    occurredAt: "2026-11-30T10:00:00Z",
    correct: true,
    hintLevel: 0,
    usedAI: false,
  };
  const requirements = { multi: ["one", "two"] };
  expect(deriveProgress([event], requirements)).toMatchObject({
    xp: 10,
    theoryLessonIds: [],
    independentLessonIds: [],
  });
  expect(
    deriveProgress(
      [event, { ...event, id: "multi2", assessmentId: "two", hintLevel: 4 }],
      requirements,
    ),
  ).toMatchObject({
    xp: 10,
    theoryLessonIds: ["multi"],
    independentLessonIds: [],
  });
  expect(
    deriveProgress(
      [event, { ...event, id: "multi3", assessmentId: "two" }],
      requirements,
    ).independentLessonIds,
  ).toEqual(["multi"]);
});
