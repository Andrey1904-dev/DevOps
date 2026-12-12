import { expect, test } from "@playwright/test";
import topics from "../../content/service-route.json" with { type: "json" };

test.use({
  headless: true,
  storageState: { cookies: [], origins: [] },
  trace: "off",
  screenshot: "off",
  video: "off",
});

test("NEXUS: resume practice, reject copied answers and reach the service handoff", async ({
  page,
}) => {
  test.setTimeout(90000);
  const heading = (name: string) =>
    page.getByRole("heading", { name, exact: true });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const counter = (n: number) =>
    page.getByText(
      `Сдано мини-экзаменов на учебных данных — ${n} из ${topics.length}`,
      { exact: true },
    );
  const xp = page.locator(".rank-mini small");
  await page.goto("/");
  await expect(xp).toHaveText(/· 0 XP$/);
  await page.getByRole("link", { name: "Короткий маршрут · NEXUS" }).click();
  try {
    await expect(page).toHaveURL(/\/workshop$/);
    await expect(heading("Путь сервиса NEXUS")).toBeVisible();
    await expect(counter(0)).toBeVisible();
  } catch (error) {
    console.error(page.url(), (await page.locator("body").innerText()).slice(0, 2000));
    throw error;
  }
  expect(topics).toHaveLength(12);
  await page
    .getByRole("link", { name: "Продолжить · " + topics[0].title })
    .click();
  for (const [index, t] of topics.entries()) {
    await expect(heading(t.title)).toBeVisible();
    await expect(heading("Теория")).toBeVisible();
    await expect(page.getByText(t.why, { exact: true })).toBeVisible();
    await expect(page.getByText(t.example, { exact: false })).toBeVisible();
    await button("Дальше · Мини-тест").click();
    await expect(heading("Мини-тест")).toBeVisible();
    await expect(page.getByText(t.question, { exact: true })).toBeVisible();
    if (t.id === "logs") {
      await button(t.choices[1 - t.right]).click();
      await expect(page.getByRole("alert")).toHaveText(t.mistake);
    }
    await button(t.choices[t.right]).click();
    await expect(heading("Практика")).toBeVisible();
    await expect(page.locator("form pre")).toHaveText(t.practice[0]);
    await expect(page.getByText(t.hint, { exact: true })).toHaveCount(0);
    await expect(button("Подсказка")).toBeVisible();
    if (t.id === "logs") {
      await button("Подсказка").click();
      await expect(page.getByText(t.hint, { exact: true })).toBeVisible();
      await page.getByRole("textbox").fill("L1 /health");
      await button("Проверить и перейти к экзамену").click();
      await expect(page.getByRole("alert")).toContainText("Пока не совпало");
    }
    await page.getByRole("textbox").fill(t.practice[1]);
    await button("Проверить и перейти к экзамену").click();
    await expect(heading("Экзамен")).toBeVisible();
    if (index === Math.floor(topics.length / 2)) {
      await page.getByRole("link", { name: "Все мини-темы" }).click();
      await expect(counter(index)).toBeVisible();
      await page.reload();
      await expect(counter(index)).toBeVisible();
      await expect(xp).toHaveText(/· 0 XP$/);
      await page.getByRole("link", { name: "Продолжить · " + t.title }).click();
      await expect(heading(t.title)).toBeVisible();
      await expect(heading("Экзамен")).toBeVisible();
    }
    expect(t.exam[0]).not.toBe(t.practice[0]);
    await expect(page.locator("form pre")).toHaveText(t.exam[0]);
    await expect(button("Подсказка")).toHaveCount(0);
    await expect(page.getByRole("textbox")).toHaveValue("");
    if (t.id === "logs") {
      await page.getByRole("textbox").fill(t.practice[1]);
      await button("Проверить экзамен").click();
      await expect(page.getByRole("alert")).toContainText("не подтверждён");
    }
    await page.getByRole("textbox").fill(t.exam[1]);
    await button("Проверить экзамен").click();
    await expect(heading("Разбор пройден")).toBeVisible();
    await page
      .getByRole("link", {
        name: /^Следующая мини-тема|^Перейти к запуску сервиса/,
      })
      .click();
  }
  await expect(counter(topics.length)).toBeVisible();
  await page.reload();
  await expect(counter(topics.length)).toBeVisible();
  await expect(xp).toHaveText(/· 0 XP$/);
  await expect(
    page.getByText("python3 labs/service-route/run.py", { exact: true }),
  ).toBeVisible();
  await expect(heading("Финал после мини-экзаменов")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /Итоговая практика/ }),
  ).toBeVisible();
});
