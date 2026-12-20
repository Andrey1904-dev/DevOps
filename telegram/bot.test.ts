import { test } from "node:test";
import assert from "node:assert/strict";
import { identity } from "./api.ts";
import {
  type Link,
  adjust,
  candidates,
  due,
  local,
  progress,
  review,
  home,
} from "./messages.ts";

const now = new Date("2026-12-21T14:00:00Z");
function link(changes: Partial<Link> = {}): Link {
  return {
    owner_id: "example",
    chat: "123",
    enabled: true,
    paused: false,
    resume_note: false,
    weekdays: "135",
    zone: "Asia/Yekaterinburg",
    at_time: "19:00",
    steps: { fact: 4, path: 1 },
    study_days: ["2026-12-20"],
    last_exam: null,
    last_active: null,
    exam_at: null,
    review_index: 0,
    ...changes,
  };
}
test("getMe and webhook inspection are read-only", async () => {
  const calls: string[] = [];
  const info = await identity(async (method) => {
    calls.push(method);
    return method === "getMe"
      ? { username: "test_bot", is_bot: true }
      : { url: "" };
  });
  assert.deepEqual(calls, ["getMe", "getWebhookInfo"]);
  assert.equal(info.webhook, false);
});
test("local clock, quiet days, DST and activity after local midnight", () => {
  assert.equal(local(now, "Asia/Yekaterinburg").time, "19:00");
  assert(due(link(), now));
  assert(!due(link({ zone: "Europe/Moscow" }), now));
  assert(!due(link({ weekdays: "26" }), now));
  assert(!due(link({ enabled: false }), now));
  assert(!due(link({ paused: true }), now));
  assert(!due(link({ last_active: new Date("2026-12-20T19:03Z") }), now));
  assert(due(link({ last_active: new Date("2026-12-20T18:59Z") }), now));
  const berlin = link({
    zone: "Europe/Berlin",
    weekdays: "7",
    at_time: "02:30",
  });
  assert(!due(berlin, new Date("2026-03-29T01:30Z")));
  assert(due(berlin, new Date("2026-10-25T00:30Z")));
  assert(due(berlin, new Date("2026-10-25T01:30Z")));
});
test("settings do not grant implicit consent", () => {
  const off = link({ enabled: false });
  for (const setting of ["/time 10:23", "/days 7,1", "/zone Europe/Moscow"])
    assert.equal(adjust(off, setting)?.enabled, false);
  for (const invalid of [
    "/time 24:00",
    "/days 8",
    "/days 0",
    "/zone Mars/Base",
    "/resume",
  ])
    assert.equal(adjust(off, invalid), null);
  assert.equal(adjust(off, "/on")?.enabled, true);
  assert.equal(adjust(link(), "/pause")?.paused, true);
  assert.equal(adjust(link({ paused: true }), "/resume")?.resume_note, true);
});
test("only completed work, no automatic achievement on restored history", () => {
  assert.equal(review(link({ steps: null }), 0), null);
  assert.equal(review(link({ steps: { fact: 3 } }), 0), null);
  assert.equal(review(link(), 0)?.template, "review-fact");
  assert.match(progress(link()), /1 из 42/);
  assert(!candidates(link(), now).some((p) => p.template.startsWith("lucia-")));
  const exam = { last_exam: "fact", exam_at: new Date(+now - 86400000) };
  assert.equal(candidates(link(exam), now)[0].template, "lucia-fact");
  assert(
    !candidates(link({ ...exam, steps: { fact: 2 } }), now).some((p) =>
      p.template.startsWith("lucia-"),
    ),
  );
  assert.equal(
    candidates(link({ resume_note: true }), now)[0].template,
    "return",
  );
  assert(
    candidates(link({ weekdays: "1", ...exam }), now)[0].template.startsWith(
      "week-",
    ),
  );
  assert(
    candidates(link(), now).some(
      (p) =>
        p.template.startsWith("brief-") &&
        p.text.includes("мини-тестом") &&
        p.text.endsWith(home),
    ),
  );
});
