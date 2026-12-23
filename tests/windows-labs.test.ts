import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { createArgs, getLab } from "../apps/lab-agent/src/security";
import { labLessons } from "../packages/domain/src";
import { labsFor, story } from "../packages/nexus-r1/model";
import pages from "../browser-release/content/lessons/index.json";
import local from "../content/lessons/index.json";
import names from "../browser-release/content/lab-names.json";

it("keeps all 20 campaign checks mapped to the same agent and lessons on both sites", () => {
  const ids = story.chapters.flatMap(labsFor).map((l) => l.id);
  const lessonByLab = new Map(Object.entries(labLessons));
  const matrix = readFileSync("docs/LABORATORIES.md", "utf8");
  expect(ids).toHaveLength(20);
  expect(new Set(ids).size).toBe(20);
  expect(matrix.match(/^\| [1-7] · [a-z-]+ \|/gm)).toHaveLength(20);
  for (const id of ids) {
    const lab = getLab(id);
    expect(lab.id).toBe(id);
    expect(names).toHaveProperty(id);
    expect(lessonByLab.has(id)).toBe(true);
    expect(matrix).toContain(" · " + id + " |");
    for (const course of [pages, local]) {
      expect(
        course.filter((l) => l.labIds.includes(id)).map((l) => l.id),
      ).toEqual([lessonByLab.get(id)]);
    }
    if (lab.image === "devops-academy-compose:1") {
      expect(["compose-release", "release-publish"]).toContain(id);
      continue;
    }
    const args = createArgs(1, id);
    expect(args[args.indexOf("--network") + 1]).toBe("none");
    expect(args).toContain("--read-only");
    expect(args.at(-1)).toBe(lab.image);
  }
  expect(ids).not.toContain("navigation-files");
  expect(ids).not.toContain("portfolio");
});

it("keeps the first HTTP explanation in the lesson before the check", async () => {
  const { default: topics } =
    await import("../browser-release/content/service-route.json");
  const first = topics[0];
  expect(first.why).toContain("HTTP");
  expect(first.sample).toContain("→ 503");
  expect(first.example).toContain("три цифры");
  expect(first.example).toContain("временной недоступности");
  expect(first.example).toContain("гипотеза");
});
