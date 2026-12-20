// Run only against the audited /DevOps/ folder in a fresh loopback preview.
import { chromium, webkit, expect } from "@playwright/test";
import lessons from "./content/lessons/index.json" with { type: "json" };

const base = "http://127.0.0.1:4186/DevOps/";
const full = process.argv.includes("--all");
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    const width = engine === webkit ? 375 : 1440;
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    page.setDefaultTimeout(4500);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/*", route => route.request().url().startsWith(base) ? route.continue() : route.abort());
    await page.goto(base);
    await page.getByRole("link", { name: "Уроки", exact: true }).click();
    let wrong = 0, passed = 0;
    for (const [i, lesson] of lessons.entries()) {
      if (!full && ![0,9,16,21,34,42,49,57,62,64].includes(i)) continue;
      await page.locator('a[href$="/lesson/'+lesson.id+'"]').first().click();
      await expect(page.locator("article h1")).toHaveText(lesson.title);
      await expect(page.locator(".worked pre")).toHaveText(lesson.example);
      await expect(page.locator(".worked p")).toHaveText(lesson.walk);
      for (const lab of lesson.labIds)
        await expect(page.locator('a[href$="/labs?task='+lab+'"]').first()).toBeVisible();
      for (const [index, task] of lesson.practiceTasks.entries()) {
        const area=page.locator("#task-"+(index+1));
        const button=name=>area.getByRole("button",{name,exact:true});
        const check=button("Проверить ответ");
        const select=option=>area.getByLabel(option.text,{exact:true}).check();
        const correct=task.options.filter(o=>task.correctOptionIds.includes(o.id));
        const bad=task.options.filter(o=>!task.correctOptionIds.includes(o.id));
        if (lesson.id.endsWith("-exam")) await expect(button("Подсказка")).toHaveCount(0);
        else if (!index) {
          await button("Подсказка").click();
          await expect(area.getByText(task.hints[0],{exact:true})).toBeVisible();
          await button("Ещё подсказка").click();
          await expect(area.getByText(task.hints[1],{exact:true})).toBeVisible();
        }
        if(correct.length>1){
          await select(correct[0]);
          await check.click();
          await expect(area.getByRole("alert")).toContainText("неполный");
          await button("Попробовать снова").click();
        }
        for(const option of bad.slice(0,full && engine===chromium ? bad.length : 1)){
          const before=await area.locator(".answer").allTextContents();
          await select(option);
          await check.click();
          const alert=area.getByRole("alert");
          await expect(alert).toContainText(option.reason);
          await expect(alert).toBeFocused();
          await button("Попробовать снова").click();
          await expect(area.locator("input").first()).toBeFocused();
          expect(await area.locator(".answer").allTextContents()).not.toEqual(before);
          wrong++;
        }
        for(const option of correct)await select(option);
        await check.click();
        await expect(area.getByRole("status")).toContainText("Проверка понимания пройдена");
        passed++;
      }
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      if (i===0) {
        await page.reload();
        await expect(page.locator("#task-1").getByRole("status")).toBeVisible();
      }
      console.log(engine.name(),lesson.id,passed,wrong);
      await page.getByRole("link",{name:"Каталог уроков",exact:true}).click();
    }
    expect(errors).toEqual([]);
    if(full)expect(passed).toBe(132);
  } finally {await browser.close()}
}
