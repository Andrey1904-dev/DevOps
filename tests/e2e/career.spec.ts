import { expect, test } from "@playwright/test";
test("portfolio report and application stage survive reload", async ({
  page,
}) => {
  await page.goto("/career");
  await page.getByRole("button", { name: "Портфолио", exact: true }).click();
  const project = page
    .locator("section")
    .filter({
      has: page.getByRole("heading", { name: "Передача смены LS CLOUD" }),
    });
  await project
    .getByLabel("Отчёт, путь к артефактам и выводы")
    .fill("Сравнил оригинал и восстановленную копию.");
  await project.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(project.getByText("Сохранено", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Отклики", exact: true }).click();
  await page.getByLabel("Компания", { exact: true }).fill("Тестовая компания");
  await page.getByLabel("Должность").fill("Администратор");
  await page.getByLabel("Источник вакансии").fill("Личный список");
  await page.getByLabel("Дата выбора").fill("2026-12-01");
  await page.getByRole("button", { name: "Добавить вакансию" }).click();
  await page.getByLabel("Этап отклика").selectOption("Собеседование");
  await expect(page.getByText("Этап сохранён", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Отклики", exact: true }).click();
  await expect(page.getByLabel("Этап отклика")).toHaveValue("Собеседование");
  await page.getByRole("button", { name: "Портфолио", exact: true }).click();
  await expect(
    project.getByLabel("Отчёт, путь к артефактам и выводы"),
  ).toHaveValue("Сравнил оригинал и восстановленную копию.");
});
