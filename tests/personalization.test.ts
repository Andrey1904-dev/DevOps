import { describe, it, expect } from "vitest";
import lessons from "../content/lessons/index.json";
import data from "../content/personalization/missions.json";
import {
  validateMissions,
  selectVariant,
  eligibleSideMissions,
  checkMissionAnswer,
  type Mission,
} from "../packages/content-engine/personalization";
import {
  defaultPersonalization,
  personalizationSchema,
  parsePersonalization,
  selectedTopic,
  humorLine,
  deliveryModes,
} from "../packages/domain/src/personalization";
import {
  deriveProgress,
  mergeEvents,
  type LearningEvent,
} from "../packages/domain/src";
const missions = data as Mission[];
describe("personalization preserves educational contracts", () => {
  it("all published lessons have valid contracts and four authored variants", () => {
    expect(validateMissions(data, lessons)).toEqual([]);
    expect(data.every((m) => m.variants.length === 4)).toBe(true);
  });
  it("forbids variant-specific checker or difficulty overrides", () => {
    const changed = structuredClone(data);
    Object.assign(changed[0].variants[0], {
      correctOptionIds: ["a"],
      difficulty: "easy",
    });
    expect(validateMissions(changed, lessons).length).toBeGreaterThan(0);
  });
  it("rejects changed prerequisites, skills, missing contract and duplicate variants", () => {
    const bad = structuredClone(data);
    bad[0].prerequisiteSkillIds = ["docker"];
    bad[0].assessedSkillIds = ["kubernetes"];
    bad[0].variants[1].id = bad[0].variants[0].id;
    expect(validateMissions(bad, lessons).length).toBeGreaterThanOrEqual(3);
    expect(validateMissions([], lessons)).toHaveLength(
      lessons
        .filter((l) => l.publicationStatus === "published")
        .flatMap((l) => l.practiceTasks).length,
    );
  });
  it("uses canonical assessment for every theme, allowing the same correct and rejecting the same wrong answers", () => {
    for (const m of missions) {
      const lesson = lessons.find((l) => l.id === m.lessonId)!;
      const task = lesson.practiceTasks.find((t) => t.id === m.taskId)!;
      for (const v of m.variants) {
        expect(checkMissionAnswer(lesson, m, v.id, task.correctOptionIds)).toBe(
          true,
        );
        expect(checkMissionAnswer(lesson, m, v.id, [])).toBe(false);
      }
    }
  });
  it("selects authored themes deterministically for all six modes", () => {
    for (const mode of Object.keys(deliveryModes)) {
      const p = personalizationSchema.parse({
        ...defaultPersonalization,
        mode,
      });
      expect(selectVariant(missions[0], p).theme).toBe(selectedTopic(p));
    }
    expect(
      selectedTopic({ ...defaultPersonalization, favoriteTopics: ["cars"] }),
    ).toBe("cars");
  });
  it("honors profanity opt-out at every intensity and has professional feedback", () => {
    for (const humor of [
      "professional",
      "sarcastic",
      "dark",
      "uncensored",
    ] as const) {
      for (const kind of ["intro", "success", "retry"] as const)
        expect(
          humorLine(
            { ...defaultPersonalization, humor, allowProfanity: false },
            kind,
          ),
        ).not.toContain("хрен");
    }
    expect(
      humorLine({ ...defaultPersonalization, humor: "professional" }, "retry"),
    ).toContain("Вернитесь к условиям");
    expect(humorLine(defaultPersonalization, "intro")).toContain("хрен");
  });
  it("interest is not knowledge: side tickets require studied prerequisites and never become available because of favorite themes", () => {
    expect([
      ...new Set(eligibleSideMissions(missions, []).map((m) => m.lessonId)),
    ]).toEqual(["it-basics"]);
    const partial = eligibleSideMissions(missions, ["it-system-model"]);
    expect(partial.some((m) => m.lessonId === "it-careers")).toBe(true);
    expect(partial.some((m) => m.lessonId === "computer-basics")).toBe(false);
    expect(
      eligibleSideMissions(missions, [
        ...new Set(missions.flatMap((m) => m.prerequisiteSkillIds)),
      ]),
    ).toHaveLength(missions.length);
  });
  it("rejects malformed profile and safely uses a fresh default", () => {
    expect(
      personalizationSchema.safeParse({
        ...defaultPersonalization,
        favoriteTopics: [],
      }).success,
    ).toBe(false);
    expect(parsePersonalization({ humor: "invalid" })).toEqual(
      defaultPersonalization,
    );
    const p = parsePersonalization(null);
    p.favoriteTopics.push("corporate");
    expect(defaultPersonalization.favoriteTopics).not.toContain("corporate");
  });
  it("variant identity survives merge and switching contexts cannot farm XP", () => {
    const event: LearningEvent = {
      id: "one",
      type: "quiz-submitted",
      lessonId: "it-basics",
      assessmentId: "it-basics-ticket",
      occurredAt: "2026-11-30T10:00:00Z",
      correct: true,
      hintLevel: 4,
      usedAI: false,
      variantId: missions[0].variants[0].id,
    };
    expect(
      deriveProgress([
        event,
        { ...event, id: "two", variantId: missions[0].variants[1].id },
      ]).xp,
    ).toBe(10);
    expect(() =>
      mergeEvents([event], [{ ...event, variantId: "other" }]),
    ).toThrow("Конфликт");
  });
});
