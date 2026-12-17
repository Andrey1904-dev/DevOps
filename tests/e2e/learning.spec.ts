import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import lessons from "../../content/lessons/index.json" with { type: "json" };
test("first lesson, objective attempt, idempotent XP, persisted reload and review", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText(`0 / ${lessons.length}`, { exact: true })).toBeVisible();
  await page
    .getByRole("link", { name: "Начать обучение", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Что такое IT", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Перейти к проверке", exact: true })
    .click();
  const task = lessons[0].practiceTasks[0];
  const right = task.options.find((o) => o.id === task.correctOptionIds[0])!;
  await page.getByLabel(right.text, { exact: true }).check();
  await page
    .getByRole("button", { name: "Проверить ответ", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Ответ прошёл проверку");
  await page.reload();
  await page.getByRole("tab", { name: "Проверка понимания" }).click();
  await page.getByLabel(right.text, { exact: true }).check();
  await page
    .getByRole("button", { name: "Проверить ответ", exact: true })
    .click();
  await page.goto("/");
  await expect(page.getByText("10 / 100 XP", { exact: true })).toBeVisible();
  await page.goto("/review");
  await expect(
    page.getByText("3 карточек в вашей коллекции", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Повторить раньше срока" }).click();
  await page.getByRole("button", { name: "Показать ответ" }).click();
  await page.getByRole("button", { name: "Вспомнил(а)", exact: true }).click();
});
test("responsive dark/light empty dashboard has no overflow or serious accessibility issues", async ({
  page,
}) => {
  for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.getByText(`0 / ${lessons.length}`, { exact: true })).toBeVisible();
    await page.evaluate(async () => { await document.fonts.ready; });
    const actual = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(actual, `Dashboard at ${width}px`).toBeLessThanOrEqual(width);
  }
  for (const theme of ["dark", "light"]) {
    await page.evaluate(
      (t) => (document.documentElement.dataset.theme = t),
      theme,
    );
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      result.violations.filter((v) =>
        ["serious", "critical"].includes(v.impact || ""),
      ),
    ).toEqual([]);
    await page.screenshot({
      path: `test-results/dashboard-${test.info().project.name}-${theme}.png`,
      fullPage: true,
    });
  }
});
test("hint and note survive navigation; invalid import shows error", async ({
  page,
}) => {
  await page.goto("/lesson/it-basics");
  await page.getByRole("tab", { name: "Проверка понимания" }).click();
  await page
    .getByRole("button", { name: "Получить следующую подсказку" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Подсказки · 1 / 4" }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Заметки и наставник" }).click();
  await page
    .getByLabel("Заметка к уроку")
    .fill("Сначала собираю факты, затем проверяю гипотезу.");
  await page
    .getByRole("button", { name: "Сохранить заметку", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Заметка сохранена", exact: true }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("tab", { name: "Заметки и наставник" }).click();
  await expect(page.getByLabel("Заметка к уроку")).toHaveValue(
    "Сначала собираю факты, затем проверяю гипотезу.",
  );
  await page.goto("/settings");
  await page.locator("input[type=file]").setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(page.getByRole("status").filter({ hasText: "Некорректная резервная копия" })).toBeVisible();
});

test("personalization survives reload and keeps hints across equivalent contexts", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.getByLabel("Режим подачи").selectOption("cars");
  await page.getByLabel("Интенсивность юмора").selectOption("professional");
  await page.getByLabel("Разрешить ненормативную лексику").uncheck();
  await page.getByRole("button", { name: "Сохранить персонализацию" }).click();
  await expect(
    page.getByText(
      "Персонализация сохранена. Она применяется с первого урока.",
    ),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Режим подачи")).toHaveValue("cars");
  await expect(
    page.getByLabel("Разрешить ненормативную лексику"),
  ).not.toBeChecked();
  await page.goto("/lesson/it-basics");
  await expect(
    page.getByText("Рабочий тикет · BAVARIA PERFORMANCE"),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Проверка понимания" }).click();
  await page
    .getByRole("button", { name: "Получить следующую подсказку" })
    .click();
  await page.getByRole("button", { name: "Другой рабочий контекст" }).click();
  await expect(page.getByText("Рабочий тикет · LS CLOUD")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Подсказки · 1 / 4" }),
  ).toBeVisible();
});

test("lab evidence survives reload, grants practical credit once and leaves theory untouched", async ({page})=>{
  await page.goto("/labs");
  const result={schemaVersion:1,source:"personal-local-agent",independentCertification:false,status:"checked",labVersion:"1.0.0",labId:"navigation-files",checkedAt:new Date().toISOString(),passed:true};
  for(const digit of ["a","b"]){
    await page.locator("input[type=file]").setInputFiles({name:"result.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({...result,attemptId:digit.repeat(32)}))});
    await expect(page.getByRole("status")).toContainText("Практика зачтена");
    await page.reload();
  }
  await page.goto("/");
  await expect(page.getByText("40 / 100 XP",{exact:true})).toBeVisible();
  await expect(page.getByText(`0 / ${lessons.length}`,{exact:true})).toBeVisible();
  await page.goto("/skills");
  await expect(page.getByText("Практика в Docker: проверена агентом")).toHaveCount(1);
});
