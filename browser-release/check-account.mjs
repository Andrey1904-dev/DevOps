// Only for a disposable local Auth/PostgREST stack and static output at 4191.
import { randomUUID } from "node:crypto";
import { chromium, webkit, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import topics from "./content/service-route.json" with { type: "json" };
const api = "http://127.0.0.1:45670";
const base = "http://127.0.0.1:4191/DevOps/";
const anon = "local-test";
const login = () => "user_" + randomUUID().replaceAll("-", "").slice(0, 12);
const a = login(),
  b = login(),
  pw = randomUUID() + randomUUID().slice(0, 12);
const engine = process.argv.includes("--webkit") ? webkit : chromium;
const browser = await engine.launch();
const errors = [];
async function tab() {
  const p = await browser.newPage({
    viewport: { width: 375, height: 812 },
    serviceWorkers: "block",
  });
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errors.push(e.name));
  await p.route("**/*", async (route) => {
    const url = route.request().url();
    if (url.startsWith(api + "/")) return route.continue();
    if (!url.startsWith(base)) {
      errors.push("unexpected origin");
      return route.abort();
    }
    return route.continue();
  });
  await p.goto(base);
  await p.locator(".port-start").waitFor();
  return p;
}
const button = (p, name) => p.getByRole("button", { name, exact: true });
async function auth(p, user, register, password = pw, duplicate = false) {
  await button(p, register ? "Регистрация" : "Войти").click();
  const d = p.locator("dialog[open]");
  await d.locator("[name=login]").fill(user);
  await d.locator("[name=password]").fill(password);
  await button(d, register ? "Создать аккаунт" : "Войти").click();
  if (duplicate) {
    await expect(d).toContainText("занят");
    await button(d, "Закрыть").click();
    return;
  }
  await button(p, "Профиль").waitFor();
}
async function profile(p) {
  await button(p, "Профиль").click();
  return p.locator("dialog[open]");
}
async function exit(p) {
  const d = await profile(p);
  await button(d, "Выйти").click();
  await button(p, "Войти").waitFor();
}
const assertJournal = async (p, count) =>
  expect(p.locator("#journal")).toContainText(count + "/42");
const client = () =>
  createClient(api, anon, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
try {
  const p = await tab();
  await assertJournal(p, 0);
  for (const width of [320, 375, 551, 768, 820, 1024, 1672, 375]) {
    await p.setViewportSize({ width, height: 812 });
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await expect(button(p, "Регистрация")).toBeInViewport();
  }
  await button(p, "Регистрация").click();
  const form = p.locator("dialog[open]");
  await form.locator("[name=login]").fill("_xx");
  expect(
    await form
      .locator("[name=login]")
      .evaluate((input) => input.checkValidity()),
  ).toBe(false);
  await form.locator("[name=password]").pressSequentially("abc12");
  expect(
    await form
      .locator("[name=password]")
      .evaluate((input) => input.checkValidity()),
  ).toBe(false);
  await p.keyboard.press("Escape");

  const t = topics[0];
  await p.goto(base + "workshop/fact/");
  await button(p, "Далее").click();
  await p.getByLabel(t.choices[t.right]).check();
  await button(p,"Проверить ответ").click();
  await p.getByRole("textbox").fill(t.practice[1]);
  await button(p, "Проверить результат").click();
  await p.getByRole("textbox").fill(t.exam[1]);
  await button(p, "Проверить результат").click();
  await p.getByRole("heading", { name: "Зачёт за мини-экзамен" }).waitFor();
  await p.goto(base);
  await assertJournal(p, 1);
  await auth(p, "  " + a.toUpperCase() + " ", true);
  await assertJournal(p, 0);
  let d = await profile(p);
  await expect(d.locator("h2")).toHaveText(a);
  await button(d, "Из гостевого профиля").click();
  await button(d, "Объединить учебные шаги").click();
  await assertJournal(p, 1);
  d = await profile(p);
  await button(d, "Сохранить в аккаунт").click();
  await expect(d).toContainText("Прогресс сохранён");
  await button(d, "Закрыть").click();
  await exit(p);
  await assertJournal(p, 1);
  console.log("Guest separated, explicit merge, signup, save, logout OK");
  await auth(p, a, true, pw, true);
  await auth(p, b, true, pw.slice(0, 6));
  await assertJournal(p, 0);
  d = await profile(p);
  await button(d, "Из аккаунта").click();
  await expect(d).toContainText("Сохранений в аккаунте пока нет");
  await button(d, "Сохранить в аккаунт").click();
  await expect(d).toContainText("Прогресс сохранён");
  await button(d, "Закрыть").click();
  await exit(p);
  await auth(p, a, false);
  await assertJournal(p, 1);
  const q = await tab();
  await auth(q, a, false);
  await assertJournal(q, 0);
  d = await profile(q);
  await button(d, "Из аккаунта").click();
  await button(d, "Объединить учебные шаги").click();
  await assertJournal(q, 1);
  await q.reload();
  await assertJournal(q, 1);
  await q.goto(base + "workshop/resources/");

  await button(q, "Далее").click();
  await q.getByText(topics[1].question, { exact: true }).waitFor();
  d = await profile(q);
  await button(d, "Сохранить в аккаунт").click();
  await expect(d).toContainText("Прогресс сохранён");
  d = await profile(p);
  await button(d, "Из аккаунта").click();
  await d.getByRole("checkbox").check();
  await button(d, "Объединить учебные шаги").click();
  await p.locator("dialog[open]").waitFor({state:"hidden"});
  await expect(p.getByText("Без сюжета")).toHaveCount(0);
  await p.getByRole("link", { name: "Продолжить", exact: true }).click();
  await p.getByText(topics[1].question, { exact: true }).waitFor();
  console.log(
    "Duplicate, six-character password, login again, device 2, journal and step OK",
  );
  const ca = client(),
    cb = client(),
    guest = client();
  const sign = async (c, login, password) => {
    const r = await c.auth.signInWithPassword({
      email: login + "@nexus-academy.invalid",
      password,
    });
    expect(r.error).toBeNull();
    return r.data.user.id;
  };
  const ida = await sign(ca, a, pw),
    idb = await sign(cb, b, pw.slice(0, 6));
  const table = (c) => c.from("academy_pages_progress");
  const current = await table(ca).select().single();
  expect(current.data.user_id).toBe(ida);
  const { snapshot, revision } = current.data;
  expect(JSON.stringify(snapshot).includes(pw)).toBe(false);
  expect((await table(guest).select()).error).toBeTruthy();
  expect((await table(guest).insert({ snapshot })).error).toBeTruthy();
  for (const [c, other] of [
    [ca, idb],
    [cb, ida],
  ]) {
    expect((await table(c).select().eq("user_id", other)).data).toEqual([]);
    expect(
      (await table(c).update({ snapshot }).eq("user_id", other).select()).data,
    ).toEqual([]);
    expect(
      (await table(c).update({ user_id: other }).eq("user_id", other)).error,
    ).toBeTruthy();
  }
  expect(
    (await table(ca).update({ snapshot }).eq("revision", revision).select())
      .data,
  ).toHaveLength(1);
  expect(
    (await table(ca).update({ snapshot }).eq("revision", revision).select())
      .data,
  ).toEqual([]);
  expect(
    (
      await table(ca)
        .update({ snapshot: { ...snapshot, notes: "not allowed" } })
        .eq("user_id", ida)
    ).error,
  ).toBeTruthy();
  // Restore an older cloud copy in a third, clean profile.
  const legacy={...snapshot, mode:"plain",scene:"4-in",steps:{fact:4,resources:2},trail:["resources"],quizzes:[["it-basics-ticket","2026-12-01T10:00:00.000Z"]]};
  expect((await table(ca).update({snapshot:legacy}).eq("user_id",ida)).error).toBeNull();
  const old=await tab();
  await auth(old,a,false);
  const panel=await profile(old);
  await button(panel,"Из аккаунта").click();
  await panel.getByRole("checkbox").check();
  await button(panel,"Объединить учебные шаги").click();
  await assertJournal(old,1);
  await expect(old.locator('a[href$="scene=4-in"]',{hasText:/Вернуться к сцене/})).toBeVisible();
  await old.getByRole("link",{name:"Продолжить",exact:true}).click();
  await expect(button(old,"Проверить результат")).toBeVisible();
  await expect(button(old,"Обычный")).toHaveCount(0);
  await old.goto(base+"lesson/it-basics/");
  await old.getByText("Проверка понимания пройдена.",{exact:true}).waitFor();
  expect(errors).toEqual([]);
  const bad = await guest.auth.signUp({
    email: "ab@nexus-academy.invalid",
    password: pw,
  });
  expect(bad.error).toBeTruthy();
  const short = await guest.auth.signUp({
    email: login() + "@nexus-academy.invalid",
    password: pw.slice(0, 5),
  });
  expect(short.error).toBeTruthy();
  console.log(engine.name(), "RLS, grants and stale revision OK");
} finally {
  await browser.close();
}
