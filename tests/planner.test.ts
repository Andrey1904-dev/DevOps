import { describe, it, expect } from "vitest";
import { dayPlan, type StudySchedule } from "../packages/domain/src";
import {
  DAILY_PRESETS,
  buildStudyWeek,
  forecastReadiness,
  measuredPace,
  weekDates,
  type StudyTask,
} from "../packages/domain/src/planner";
import { defaultSchedule, scheduleSchema } from "../apps/web/src/storage";
const daily: StudySchedule = {
  mode: "daily",
  cycleStart: "2026-11-30",
  timezone: "Asia/Yekaterinburg",
  dailyMinutes: 180,
};
const task = (
  id: string,
  kind: StudyTask["kind"] = "theory",
  estimatedMinutes = 60,
): StudyTask => ({
  id,
  title: id,
  kind,
  estimatedMinutes,
  difficulty: "beginner",
  prerequisiteSkillIds: [],
});
describe("daily learning with optional legacy shifts", () => {
  it("defaults to seven three-hour days and preserves 14/21/28h presets", () => {
    expect(defaultSchedule.mode).toBe("daily");
    expect(defaultSchedule.dailyMinutes).toBe(180);
    expect(
      weekDates("2026-11-30").reduce(
        (sum, date) => sum + dayPlan(date, defaultSchedule).minutes,
        0,
      ),
    ).toBe(1260);
    expect(Object.values(DAILY_PRESETS).map((m) => (m * 7) / 60)).toEqual([
      14, 21, 28,
    ]);
  });
  it("keeps old records as 2/2 instead of silently changing saved schedules", () => {
    expect(
      weekDates("2026-11-30")
        .slice(0, 4)
        .map((date) => dayPlan(date, { cycleStart: "2026-11-30" }).isWorkDay),
    ).toEqual([true, true, false, false]);
  });
  it("allows individual days and voluntary rest including weekends", () => {
    const s = {
      ...daily,
      weekdayMinutes: { "0": 120 },
      overrides: { "2026-12-01": 0 },
    };
    expect(dayPlan("2026-12-01", s).isRestDay).toBe(true);
    expect(dayPlan("2026-12-06", s).minutes).toBe(120);
    expect(dayPlan("2026-12-05", s).minutes).toBe(180);
  });
  it("uses local calendar day at midnight and validates dates/settings", () => {
    expect(weekDates("2026-11-30T20:00:00Z")[0]).toBe("2026-12-01");
    expect(() => weekDates("2026-02-30")).toThrow();
    expect(
      scheduleSchema.safeParse({ ...daily, dailyMinutes: 10 }).success,
    ).toBe(false);
    expect(
      scheduleSchema.safeParse({ cycleStart: "2026-11-30", workMinutes: 90 })
        .success,
    ).toBe(true);
  });
  it("allocates only available prerequisites, includes breaks, and never exceeds a day budget", () => {
    const tasks = [
      task("new", "theory", 70),
      task("practice", "practice", 60),
      task("lab", "lab", 60),
      { ...task("locked"), prerequisiteSkillIds: ["missing"] },
      task("review", "review", 10),
    ];
    const plan = buildStudyWeek("2026-11-30", daily, tasks, {
      studiedSkillIds: [],
      completedTaskIds: [],
      labAvailable: true,
    });
    expect(plan[0]!.blocks[0]!.kind).toBe("review");
    expect(plan.flatMap((d) => d.blocks).some((b) => b.kind === "break")).toBe(
      true,
    );
    expect(plan.flatMap((d) => d.blocks).some((b) => b.kind === "lab")).toBe(
      true,
    );
    expect(
      plan.flatMap((d) => d.blocks).some((b) => b.taskId === "locked"),
    ).toBe(false);
    for (const day of plan)
      expect(
        day.blocks.reduce((n, b) => n + b.minutes, day.unallocatedMinutes),
      ).toBe(day.budgetMinutes);
  });
  it("fatigue selects review only; no lab is assigned without a suitable computer", () => {
    const tasks = [task("review", "review"), task("new"), task("lab", "lab")];
    expect(
      buildStudyWeek("2026-11-30", daily, tasks, {
        studiedSkillIds: [],
        completedTaskIds: [],
        fatigued: true,
      })
        .flatMap((d) => d.blocks)
        .every((b) => b.kind === "review" || b.kind === "break"),
    ).toBe(true);
    expect(
      buildStudyWeek("2026-11-30", daily, tasks, {
        studiedSkillIds: [],
        completedTaskIds: [],
      })
        .flatMap((d) => d.blocks)
        .some((b) => b.kind === "lab"),
    ).toBe(false);
  });
  it("rebuilds missed work without doubling budget or erasing completed work", () => {
    const p = buildStudyWeek(
      "2026-12-04",
      daily,
      [task("done"), task("remaining")],
      { studiedSkillIds: [], completedTaskIds: ["done"] },
    );
    expect(p[0]!.date).toBe("2026-12-04");
    expect(p[0]!.budgetMinutes).toBe(180);
    expect(p.flatMap((d) => d.blocks).some((b) => b.taskId === "done")).toBe(
      false,
    );
  });
  it("uses measured pace only after three actual observations and never changes difficulty", () => {
    const observations = Array.from({ length: 3 }, (_, i) => ({
      taskId: String(i),
      kind: "theory" as const,
      estimatedMinutes: 30,
      actualMinutes: 60,
      completedAt: "2026-11-30T10:00:00Z",
    }));
    expect(measuredPace(observations.slice(0, 2), "theory")).toBeUndefined();
    expect(measuredPace(observations, "theory")).toBe(2);
    const t = task("one", "theory", 30);
    const p = buildStudyWeek("2026-11-30", daily, [t], {
      studiedSkillIds: [],
      completedTaskIds: [],
      observations,
    });
    expect(
      p
        .flatMap((d) => d.blocks)
        .filter((b) => b.taskId === "one")
        .reduce((n, b) => n + b.minutes, 0),
    ).toBe(60);
    expect(t.difficulty).toBe("beginner");
  });
  it("does not invent readiness dates from XP or theoretical answers", () => {
    expect(forecastReadiness("2026-12-10T10:00:00Z", ["a"], [], 0).status).toBe(
      "insufficient-data",
    );
    expect(
      forecastReadiness("2026-12-10T10:00:00Z", ["a", "b", "c", "d"], [], 1260)
        .status,
    ).toBe("insufficient-data");
    const evidence = [
      {
        skillId: "a",
        confirmedAt: "2026-11-30T10:00:00Z",
        activeMinutes: 120,
        source: "verified-practice" as const,
      },
      {
        skillId: "b",
        confirmedAt: "2026-12-04T10:00:00Z",
        activeMinutes: 180,
        source: "verified-practice" as const,
      },
      {
        skillId: "c",
        confirmedAt: "2026-12-08T10:00:00Z",
        activeMinutes: 180,
        source: "verified-practice" as const,
      },
    ];
    expect(
      forecastReadiness(
        "2026-12-10T10:00:00Z",
        ["a", "b", "c", "d"],
        evidence,
        1260,
      ).status,
    ).toBe("estimate");
    expect(
      forecastReadiness("2026-12-10T10:00:00Z", ["a", "b", "c"], evidence, 1260)
        .status,
    ).toBe("criteria-met");
  });
});
