// Run against the local output of audit.py, with /DevOps/ below the server root.
import { chromium, webkit, expect } from "@playwright/test";
import lessons from "./content/lessons/index.json" with { type: "json" };
import guides from "./content/junior.json" with { type: "json" };

const base = process.argv.includes("--explanations") ? "http://127.0.0.1:4186/DevOps/" : "http://127.0.0.1:4183/DevOps/";
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 375, height: 812 },
    });
    await page.route("**/*",route=>route.request().url().startsWith(base) ? route.continue() : route.abort());
    page.setDefaultTimeout(6000);
    const lesson = lessons.find((l) => l.id === "it-basics");
    const first = lesson.practiceTasks[0];
    const second = page.getByRole("heading", {
      name: lesson.practiceTasks[1].prompt,
      exact: true,
    });
    await page.goto(base + "lesson/it-basics/");
    for (const id of first.correctOptionIds) {
      await page
        .getByLabel(first.options.find((o) => o.id === id).text, {
          exact: true,
        })
        .first()
        .check();
    }
    await page.getByRole("button", { name: "Проверить ответ" }).first().click();
    await page
      .getByText("Проверка понимания пройдена.", { exact: true })
      .waitFor();
    await page.goto(base);
    await page.getByRole("link", { name: "Продолжить", exact: true }).click();
    await expect(page).toHaveURL(/\/DevOps\/lesson\/it-basics\/?\?task=2$/);
    await expect(second).toBeInViewport();
    await page.reload();
    await expect(second).toBeInViewport();
    await expect(
      page.getByText("Проверка понимания пройдена.", { exact: true }),
    ).toBeVisible();
    for (const g of guides) {
      await page.goto(base + "labs/?junior=" + g.id);
      await page.getByRole("link", { name: "Вернуться в свой блок" }).click();
      const block = page.locator("#block-" + g.after + " h3").first();
      await expect(block).toBeInViewport();
      await page.reload();
      await expect(block).toBeInViewport();
    }
    console.log(
      engine.name(),
      "PASS task resume, reload and Junior block returns",
    );
  } finally {
    await browser.close();
  }
}
