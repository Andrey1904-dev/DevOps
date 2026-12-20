import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { chromium, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";
import { poll, receive, deliver, tick } from "../worker.ts";
import { home, menu, local } from "../messages.ts";
import type { Api } from "../api.ts";
import topics from "../../browser-release/content/service-route.json" with { type: "json" };
const base = "http://127.0.0.1:4191/DevOps/",
  api = "http://127.0.0.1:45670";
assert(process.env.NEXUS_TEST_PASSWORD);
const sql = postgres({
  host: "127.0.0.1",
  port: 45673,
  username: "nexus_worker",
  database: "postgres",
  password: process.env.NEXUS_TEST_PASSWORD,
  ssl: false,
  onnotice: () => {},
});
const out: { text: string; chat_id: string }[] = [];
const mock: Api = async (method, p) => {
  if (method === "getUpdates") return [];
  assert.equal(method, "sendMessage");
  out.push(p as (typeof out)[number]);
  return {};
};
let id = 10;
const incoming = (chat: number, text: string, type = "private") => ({
  update_id: id++,
  message: {
    chat: { id: chat, type },
    from: { id: chat, is_bot: false },
    date: Math.floor(Date.now() / 1000),
    text,
  },
});
const say = async (chat: number, text: string) => {
  const before = out.length;
  await receive(sql, mock, incoming(chat, text));
  assert.equal(out.length, before + 1);
  assert.equal(out.at(-1)?.chat_id, String(chat));
  return out.at(-1)!.text;
};
const first = 101,
  second = 202;
const get = async (chat = first) =>
  (await sql`select * from nexus_chat.links where chat=${chat}`)[0];
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const browser = await chromium.launch();
const password = randomUUID();
const errors: string[] = [];
async function tab() {
  const p = await browser.newPage({ viewport: { width: 375, height: 812 } });
  p.setDefaultTimeout(4500);
  await p.route("**/*", (route) => {
    const url = route.request().url();
    if (url.startsWith(api + "/") || url.startsWith(base))
      return route.continue();
    errors.push("external");
    return route.abort();
  });
  p.on("pageerror", () => errors.push("page"));
  await p.goto(base);
  return p;
}
async function auth(p: Page, name: string) {
  await p.locator("dialog[open] [name=login]").fill(name);
  await p.locator("dialog[open] [name=password]").fill(password);
  await p.locator("dialog[open] form button").click();
  await button(p, "Профиль").waitFor();
}
const client = () =>
  createClient(api, "local-test", {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const a = "test" + randomUUID().slice(0, 8),
  b = "test" + randomUUID().slice(0, 8);
try {
  await poll(sql, mock, "local_test_bot");
  await assert.rejects(
    async () => sql`select snapshot from public.academy_pages_progress`,
  );
  assert((await client().rpc("nexus_telegram", { action: "issue" })).error);
  const p = await tab();
  await button(p, "Регистрация").click();
  await auth(p, a);
  await button(p, "Профиль").click();
  await p.getByText("Telegram · по желанию").click();
  await button(p, "Получить код привязки").click();
  const cmd = await p.locator("dialog details code").innerText();
  await receive(sql, mock, incoming(first, cmd, "group"));
  assert.equal(out.length, 0);
  const bind = incoming(first, cmd);
  await receive(sql, mock, bind);
  await receive(sql, mock, bind);
  assert.equal(out.length, 1);
  assert.match(out[0].text, /Привязка подтверждена/);
  assert.match(await say(second, cmd), /недействителен/);
  assert.equal((await get()).enabled, false);
  assert.equal((await get()).code_hash, null);
  const other = client();
  assert(
    !(
      await other.auth.signUp({ email: b + "@nexus-academy.invalid", password })
    ).error,
  );
  const issue = async () => {
    const r = await other.rpc("nexus_telegram", { action: "issue" });
    assert(!r.error);
    return "/start " + r.data.code;
  };
  const expired = await issue();
  await sql`update nexus_chat.links set expires=now()-interval '1 second' where chat is null`;
  assert.match(await say(second, expired), /недействителен/);
  const fresh = await issue();
  assert.match(await say(first, fresh), /недействителен/);
  assert.match(await say(second, fresh), /подтверждена/);
  assert.notEqual((await get()).owner_id, (await get(second)).owner_id);
  console.log(
    "OK private link, expiry, code consumed once, replay ignored, two accounts, least privilege",
  );
  await p.keyboard.press("Escape");
  await p.goto(base + "workshop/fact/");
  await button(p, "Далее").waitFor();
  assert.equal((await get()).last_active, null);
  await button(p, "Далее").click();
  await expect.poll(async () => !!(await get()).last_active).toBe(true);
  assert.equal((await get(second)).last_active, null);
  const stamp = (await get()).last_active.getTime();
  await p.reload();
  await button(p, "Профиль").click();
  await button(p, "Сохранить в аккаунт").click();
  await expect
    .poll(
      async () =>
        (await sql`select nexus_chat.steps(101) as steps`)[0].steps?.fact,
    )
    .toBe(1);
  assert.equal((await get()).last_active.getTime(), stamp);
  await p.keyboard.press("Escape");
  assert.match(await say(first, menu[0]), new RegExp("resume=1"));
  await p.goto(home.replace("https://andrey1904-dev.github.io/DevOps/", base));
  await expect(p.getByRole("radio").first()).toBeVisible();
  const t = topics[0];
  await p.getByLabel(t.choices[t.right], { exact: true }).check();
  await button(p, "Проверить ответ").click();
  for (const x of [t.practice, t.exam]) {
    await expect(p.locator("form pre")).toHaveText(x[0]);
    await p.getByRole("textbox").fill(x[1]);
    await button(p, "Проверить результат").click();
  }
  await expect.poll(async () => (await get()).last_exam).toBe("fact");
  await button(p, "Профиль").click();
  await button(p, "Сохранить в аккаунт").click();
  await expect
    .poll(
      async () =>
        (await sql`select nexus_chat.steps(101) as steps`)[0].steps?.fact,
    )
    .toBe(4);
  assert.match(await say(first, menu[1]), /1 из 42/);
  assert.match(await say(second, menu[1]), /нет копии/);
  assert.match(await say(first, menu[2]), /Две минуты/);
  assert.doesNotMatch(await say(second, menu[2]), /Две минуты/);
  // Even a disconnected Telegram RPC must not prevent a local step.
  const current = (await get()).last_active.getTime();
  const clean = await tab();
  await clean.goto(base + "?resume=1");
  await auth(clean, a);
  await button(clean, "Профиль").click();
  await button(clean, "Из аккаунта").click();
  await button(clean, "Объединить учебные шаги").click();
  await expect(clean.locator(".mission h1")).toHaveText(topics[1].title);
  assert.equal((await get()).last_active.getTime(), current);
  console.log(
    "OK entry, explicit study, reload/save/restore excluded, resume after login and account separation",
  );
  await clean.route("**/rpc/nexus_telegram", (route) => route.abort());
  await button(clean, "Далее").click();
  await expect(clean.getByRole("radio").first()).toBeVisible();
  await clean.reload();
  await expect(clean.getByRole("radio").first()).toBeVisible();
  assert.equal((await get()).last_active.getTime(), current);
  const today = new Date();
  const tomorrow = new Date(+today + 86400000);
  const zone = "Asia/Yekaterinburg";
  await say(first, menu[3]);
  await say(first, "/zone " + zone);
  await say(first, "/time " + local(tomorrow, zone).time);
  await say(first, "/days 1,2,3,4,5,6,7");
  assert.equal(await deliver(sql, mock, "101", tomorrow), false);
  await say(first, "/on");
  assert.equal(await deliver(sql, mock, "101", today), false);
  const quiet = local(tomorrow, zone).weekday === "1" ? "2" : "1";
  await say(first, "/days " + quiet);
  assert.equal(await deliver(sql, mock, "101", tomorrow), false);
  await say(first, "/days 1,2,3,4,5,6,7");
  await say(first, "/zone Europe/Moscow");
  assert.equal(await deliver(sql, mock, "101", tomorrow), false);
  await say(first, "/zone " + zone);
  const delayed = incoming(first, "/pause");
  delayed.message.date -= 600;
  const before = out.length;
  const inbox: Api = async (method, params) =>
    method === "getUpdates" ? [delayed] : mock(method, params);
  await poll(sql, inbox, "local_test_bot");
  await poll(sql, inbox, "local_test_bot");
  assert.equal(out.length, before + 1);
  assert.equal((await get()).paused, true);
  assert.equal(await deliver(sql, mock, "101", tomorrow), false);
  await say(first, "/resume");
  const count = out.length;
  await Promise.all([tick(sql, mock, tomorrow), tick(sql, mock, tomorrow)]);
  await tick(sql, mock, tomorrow);
  assert.equal(out.length, count + 1);
  assert.equal((await sql`select * from nexus_chat.sent`).length, 1);
  const later = new Date(+tomorrow + 86400000);
  await assert.rejects(
    deliver(
      sql,
      async () => {
        throw Error("mock timeout");
      },
      "101",
      later,
    ),
  );
  assert.equal(await deliver(sql, mock, "101", later), false);
  for (let i = 2; i <= 14; i++)
    await tick(sql, mock, new Date(+tomorrow + i * 86400000));
  const bodies = out.slice(count).map((o) => o.text);
  assert.equal(new Set(bodies).size, bodies.length);
  assert.equal(bodies.length, 14);
  assert(bodies.some((s) => s.includes("Итог за 7 дней")));
  console.log(
    "OK consent, active day, pause, two concurrent workers, restart, timeout, 14 days without repeated text",
  );
  await p.keyboard.press("Escape");
  await button(p, "Профиль").click();
  await p.getByText("Telegram · по желанию").click();
  await button(p, "Отвязать Telegram и отменить код").click();
  await expect.poll(async () => !!(await get())).toBe(false);
  assert.equal(
    await deliver(sql, mock, "101", new Date(+tomorrow + 16 * 86400000)),
    false,
  );
  assert.match(await say(first, menu[1]), /одноразовую/);
  assert(await get(second));
  await say(second, "/unlink");
  assert(!(await get(second)));
  assert.deepEqual(errors, []);
  console.log("OK revoke via profile and bot, zero external requests");
} finally {
  await browser.close();
  await sql.end();
}
