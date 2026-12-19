import { readFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import story from "./story.json" with { type: "json" };

const content = process.argv[2] || "content";
const read = (file) =>
  JSON.parse(readFileSync(content + "/" + file + ".json", "utf8"));
const topics = read("service-route"),
  lessons = read("lessons/index"),
  blocks = read("first-job"),
  final = read("junior-final");
const chapter = story.chapters,
  missions = chapter.flatMap((c) => c.missions);
const scenes = [...chapter.flatMap((c) => c.scenes), ...story.epilogue];
assert.equal(story.edition, "3.2-r1");
assert.deepEqual(
  chapter.map((c) => c.year),
  ["I", "II", "III", "IV", "V", "VII", "VIII"],
);
assert.equal(new Set(lessons.map((l) => l.id)).size, 65);
assert.equal(lessons.flatMap((l) => l.practiceTasks).length, 132);
assert.equal(missions.length, 42);
assert.equal(new Set(missions.map((m) => m.topic)).size, 42);
assert.deepEqual(
  missions.map((m) => [m.topic, m.lesson]),
  topics.map((t) => [t.id, t.lesson]),
);
assert.deepEqual(
  chapter.map((c) => c.missions.map((m) => m.topic)),
  blocks.map((b) => b.topics),
);
assert.deepEqual(
  story.labs.map((l) => l.id),
  blocks.flatMap((b) => b.labs),
);
assert.equal(new Set(story.labs.map((l) => l.id)).size, 20);
assert.equal(story.final.length, 9);
assert.deepEqual(
  story.final.map((t) => [t.id, t.lesson]),
  final.map((t) => [t.id, t.lesson]),
);
assert.equal(new Set(scenes.map((s) => s.id)).size, 44);
assert.equal(story.epilogue.length, 2);
assert.equal(story.epilogue[0].title, "Чек №017");
assert.equal(scenes[0].title, "Первое собеседование");
assert.ok(
  scenes
    .find((s) => s.page === 42)
    .lines.some((l) => l.text.includes("восемь лет")),
);
for (const [i, c] of chapter.entries()) {
  assert.equal(i + 1, c.number);
  assert.deepEqual(
    c.scenes.map((s) => s.kind),
    ["start", "in", "side", "out", "after", "last"],
  );
  assert.ok(c.title && c.timeline && c.scale && c.rate && c.position);
}
for (const scene of scenes)
  assert.ok(scene.title && scene.place && scene.lines.some((l) => l.who));
for (const [i, m] of missions.entries()) {
  assert.equal(m.number, i + 1);
  assert.ok(
    m.outcome &&
      m.lines.filter((l) => l.who).length === 2 &&
      lessons.some((l) => l.id === m.lesson),
  );
  assert.ok(!JSON.stringify(m).includes('"exam"'));
}
for (const lab of story.labs) {
  assert.ok(
    lab.brief &&
      missions.some((m) => m.topic === lab.topic) &&
      lessons.some((l) => l.labIds.includes(lab.id)),
    lab.id,
  );
}
for (const link of story.admin.flatMap((t) => t.links))
  assert.ok(lessons.some((l) => l.id === link) || link === "backup", link);
console.log(
  "r1: 7 chapters, 42 missions, 35 events + 7 extra scenes, 2 epilogue scenes, 20 labs, 9 assignments, 65 lessons and 132 exercises",
);
