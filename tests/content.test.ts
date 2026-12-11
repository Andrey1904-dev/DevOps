import { describe, expect, it } from "vitest";
import lessons from "../content/lessons/index.json";
import skills from "../content/curriculum/skills.json";
import { validateLessons, publishedLessons } from "../packages/content-engine";

describe("content release gate", () => {
  it("accepts the starter and Linux access lessons with linked skills", () => {
    expect(
      validateLessons(lessons, skills, [
        "site-recovery", "network-dns-tls", "network-loopback", "network-final-exam", "backup-recovery", "bash-backup", "git-merge", "python-report", "rest-report", "sql-report", "automation-exam", "ansible-config", "compose-release", "release-publish", "linux-final-exam", "identity-report",
        "process-stall",
        "log-failure",
        "shift-access",
        "navigation-files",
        "first-day-files",
      ]),
    ).toEqual([]);
    expect(publishedLessons(lessons)).toHaveLength(65);
  });
  it("returns useful errors instead of crashing on malformed input", () => {
    expect(validateLessons([{}], skills).length).toBeGreaterThan(0);
    expect(validateLessons(null, skills).length).toBeGreaterThan(0);
  });
  it("rejects a prerequisite cycle and unknown skill", () => {
    const bad = structuredClone(lessons);
    bad[0]!.prerequisites = [bad[2]!.id];
    bad[0]!.skillIds = ["nonexistent"];
    const errors = validateLessons(bad, skills, [
      "site-recovery", "network-dns-tls", "network-loopback", "network-final-exam", "backup-recovery", "bash-backup", "git-merge", "python-report", "rest-report", "sql-report", "automation-exam", "ansible-config", "compose-release", "release-publish", "linux-final-exam", "identity-report",
      "process-stall",
      "log-failure",
      "shift-access",
      "navigation-files",
      "first-day-files",
    ]);
    expect(errors.some((e) => e.message.includes("Цикл"))).toBe(true);
    expect(
      errors.some((e) => e.message.includes("Неизвестная компетенция")),
    ).toBe(true);
  });
  it("rejects duplicate tasks and invalid answer keys", () => {
    const bad = structuredClone(lessons);
    bad[0]!.practiceTasks[0]!.correctOptionIds = ["missing"];
    bad[1]!.practiceTasks[0]!.id = bad[0]!.practiceTasks[0]!.id;
    const errors = validateLessons(bad, skills, [
      "site-recovery", "network-dns-tls", "network-loopback", "network-final-exam", "backup-recovery", "bash-backup", "git-merge", "python-report", "rest-report", "sql-report", "automation-exam", "ansible-config", "compose-release", "release-publish", "linux-final-exam", "identity-report",
      "process-stall",
      "log-failure",
      "shift-access",
      "navigation-files",
      "first-day-files",
    ]);
    expect(errors.some((e) => e.message.includes("ключ ответа"))).toBe(true);
    expect(errors.some((e) => e.message.includes("повторный"))).toBe(true);
  });
  it("requires four hints and existing lab references", () => {
    const hints = structuredClone(lessons);
    hints[0]!.practiceTasks[0]!.hints.pop();
    expect(validateLessons(hints, skills).length).toBeGreaterThan(0);
    const labs = lessons.map((lesson, index) => ({
      ...lesson,
      labIds: index === 0 ? ["not-created"] : [],
    }));
    expect(
      validateLessons(labs, skills).some((e) =>
        e.message.includes("лаборатория"),
      ),
    ).toBe(true);
  });
  it("never publishes drafts", () => {
    const catalog = structuredClone(lessons);
    catalog[0]!.publicationStatus = "draft";
    expect(publishedLessons(catalog)).toHaveLength(lessons.length - 1);
  });
});
