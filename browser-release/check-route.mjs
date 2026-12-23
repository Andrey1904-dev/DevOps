// Run from the repository root against audit.py output on loopback only.
// No persistent profile, remote requests, trace, screenshots or answer logging.
import { chromium, webkit, expect } from "@playwright/test";
import topics from "./content/service-route.json" with { type: "json" };
import work from "./content/junior-final.json" with { type: "json" };
import story from "../packages/nexus-r1/story.json" with { type: "json" };
import blocks from "./content/first-job.json" with { type: "json" };
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { randomBytes } from "node:crypto";

const base = "http://127.0.0.1:4187/DevOps/";
const hex = () => randomBytes(16).toString("hex");

// Input fixtures for the read-only simulator, derived from each exercise.
function inputs(t, [prompt, answer]) {
  const path = prompt.match(/(?:\/\w+)+\.\w+/)?.[0];
  switch (t.id) {
    case "where":
      return ["pwd"];
    case "locate":
      return ["ls", "ls " + answer.split("/")[0]];
    case "read-config":
      return ["cat " + prompt.match(/\w+\/service\.conf/)[0]];
    case "read-log":
      return ["cat logs/access.log"];
    case "latest":
      return ["tail -n 1 logs/access.log"];
    case "filter":
      return ["grep -F " + prompt.match(/ (\/\w+)/)[1] + " logs/access.log"];
    case "process-user":
      return [t.sample.split("\n")[0]];
    case "config-read":
      return ["ls -l " + prompt.match(/access\/\w+\.conf/)[0]];
    case "config-path":
      return [
        "ls -ld " +
          [...path.matchAll(/\/\w+(?=\/)/g)]
            .map((m) => path.slice(0, m.index + m[0].length))
            .join(" "),
      ];
    case "process-groups":
      return [
        "id -G",
        "ls -ln " + path,
        "cat /proc/" + prompt.match(/PID (\d+)/)[1] + "/status",
      ];
    default:
      throw Error(t.id);
  }
}

// Feed the actual CLI one temporary synthetic agent record, outside the clone.
function packet(code) {
  const cwd = mkdtempSync(join(tmpdir(), "nexus-test-"));
  try {
    const dir = join(cwd, ".local", "first-job-receipts");
    mkdirSync(dir, { recursive: true });
    const issue = () =>
      execFileSync(process.execPath, [resolve("scripts/academy-proof.mjs")], {
        cwd,
        input: code + "\n",
        encoding: "utf8",
        stdio: "pipe",
      });
    const record = join(dir, hex() + ".json");
    const result = {
      kind: "lab",
      labId: code.split(".")[0],
      issued: Date.now(),
      digest: hex() + hex(),
    };
    writeFileSync(record, JSON.stringify({ ...result, passed: false }));
    expect(issue).toThrow(/нет успешной проверки/);
    writeFileSync(record, JSON.stringify({ ...result, passed: true }));
    const output = issue();
    const pin = output.trim().split(" ").at(-1);
    expect(issue()).toEqual(output);
    const buffer = readFileSync(
      join(cwd, ".local", "academy-" + code.split(".")[1] + ".json"),
    );
    return {
      pin,
      file: { name: "fixture.json", mimeType: "application/json", buffer },
    };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch({ headless: true });
  try {
    const width = engine === chromium ? 1440 : 375;
    const page = await browser.newPage({
      viewport: { width, height: 850 },
      serviceWorkers: "block",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (route) =>
      route.request().url().startsWith(base) ? route.continue() : route.abort(),
    );
    page.setDefaultTimeout(6000);
    const button = (name) => page.getByRole("button", { name, exact: true });
    const link = (name) => page.getByRole("link", { name, exact: true });
    const alert = page.locator(".mission [role=alert]");
    const submit = async (value) => {
      await page.locator(".mission input").fill(value);
      await page.locator(".mission button[type=submit]").click();
    };
    const fit = async () =>
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    await page.goto(base);
    await link("Начать обучение").click();
    await link("Далее").click();
    await link("Далее").click();
    for (const [i, t] of topics.entries()) {
      console.log(engine.name(), i + 1, t.id);
      await expect(page.locator(".mission h1")).toHaveText(t.title);
      await expect(page.locator(".worked pre")).toHaveText(t.sample);
      await expect(page.locator(".worked")).toContainText(t.example);
      await expect(button("4 · Экзамен")).toBeDisabled();
      await button("Далее").click();
      for (const [j, label] of t.choices.entries()) {
        if (j === t.right) continue;
        await page.getByLabel(label, { exact: true }).check();
        await button("Проверить ответ").click();
        await expect(alert).toContainText(t.feedback[j]);
        await button("Попробовать снова").click();
      }
      await page.getByLabel(t.choices[t.right], { exact: true }).check();
      await button("Проверить ответ").click();
      for (const fixture of [t.practice, t.exam]) {
        const exam = fixture === t.exam;
        await expect(page.locator(".mission form pre")).toHaveText(fixture[0]);
        if (!exam) {
          await button("Подсказка").click();
          await expect(page.getByText(t.nudge, { exact: true })).toBeVisible();
          await button("Ещё подсказка").click();
          await expect(page.getByText(t.hint, { exact: true })).toBeVisible();
        } else {
          await expect(button("Подсказка")).toHaveCount(0);
          await expect(page.locator(".mission form details")).toHaveCount(0);
          if (t.files)
            await expect(page.locator(".mission output")).toHaveText("");
          await submit(t.practice[1]);
          await expect(alert).toContainText("не подтверждён");
        }
        if (t.files) {
          await submit(fixture[1]);
          await expect(alert).toContainText("получи вывод");
          for (const input of inputs(t, fixture)) await submit(input);
        }
        await fit();
        await submit(fixture[1]);
      }
      await expect(page.locator(".mission h2").first()).toHaveText(
        "Зачёт за мини-экзамен",
      );
      if (i + 1 < topics.length) {
        const next = page.locator(
          '.mission a[href$="/workshop/' + topics[i + 1].id + '"]',
        );
        if (await next.count()) await next.first().click();
        else {
          await page.locator('.mission a[href*="/labs?task="]').first().click();
          await link("Все миссии и подготовка").click();
          await page
            .locator('a[href$="/workshop/' + topics[i + 1].id + '"]')
            .first()
            .click();
        }
      }
    }
    await page.goto(base + "port-shift/#journal");
    await expect(page.locator("#journal")).toContainText("42/42");
    await expect(page.locator("#journal")).toContainText("0/20");
    await page.goto(base + "workshop/");
    for (const [i, chapter] of story.chapters.entries()) {
      const expected = story.labs.filter((l) =>
        chapter.missions.some((m) => m.topic === l.topic),
      );
      const section = page.locator("#block-" + blocks[i].topics.at(-1));
      await expect(section.locator('a[href*="/labs?task="]')).toHaveCount(
        expected.length,
      );
      for (const lab of expected)
        await expect(
          section.locator('a[href$="/labs?task=' + lab.id + '"]'),
        ).toHaveCount(1);
    }
    for (const t of work) {
      const card = page.locator('[data-task="' + t.id + '"]');
      await card.locator("summary").click();
      for (let j = 0; j < 2; j++) {
        await card
          .getByRole("button", { name: t.answers[1], exact: true })
          .click();
        await expect(card.getByRole("alert")).toContainText(t.why);
        await card
          .getByRole("button", { name: t.answers[0], exact: true })
          .click();
        await expect(card).toContainText(t.practice);
        await card.getByText("Открыть новое условие").click();
        const variant = (await card.locator("h3").textContent()).at(-1);
        await expect(card).toContainText(t.cases[variant === "A" ? 0 : 1]);
        await card.getByText("Сбросить карточку и сменить вариант").click();
        await expect(card.getByRole("status")).toContainText(
          variant === "A" ? "B" : "A",
        );
      }
      await card.locator("summary").click();
    }
    for (const [id, title] of [
      ["windows", "Подготовить Windows и WSL2"],
      ["mac", "Подготовить Mac"],
    ]) {
      await link(title).click();
      const guide = page.locator("#setup-" + id);
      await expect(guide.locator("h2")).toBeVisible();
      expect(
        await guide
          .locator("a")
          .evaluateAll((links) =>
            links.every(
              (a) =>
                a.protocol === "https:" &&
                a.rel.includes("noopener") &&
                a.rel.includes("noreferrer"),
            ),
          ),
      ).toBe(true);
      await fit();
      await link("Все миссии и подготовка").click();
    }
    await page.goto(base + "labs/");
    for (const id of blocks.flatMap((b) => b.labs)) {
      await page.locator(".proof select").selectOption(id);
      await expect(page.locator(".proof select")).toHaveValue(id);
      await button("Получить код попытки").click();
      await expect(page.locator("#challenge")).toContainText(id + ".");
    }
    await page.reload();
    await expect(page.locator(".proof select")).toHaveValue("release-publish");
    const { pin, file } = packet(
      await page.locator("#challenge").textContent(),
    );
    const upload = page.locator(".proof input[type=file]");
    await page.locator(".proof input:not([type=file])").fill(pin.slice(1));
    await upload.setInputFiles(file);
    await expect(page.locator(".proof")).toContainText("Квитанция отклонена");
    await page.locator(".proof input:not([type=file])").fill(pin);
    await upload.setInputFiles(file);
    await expect(page.locator(".port-log")).toContainText("Зачтено");
    await page.reload();
    await expect(page.locator(".proof")).toContainText("1 из 20");
    await expect(button("Получить код попытки")).toHaveCount(0);
    await expect(page.locator(".proof")).toContainText(
      "Повторный зачёт исключён",
    );
    await page.goto(base + "workshop/");
    const credited = page
      .locator("li")
      .filter({ has: page.locator('a[href$="/workshop/deploy"]') });
    await expect(credited.first()).toContainText("Практика зачтена");
    const other = page
      .locator("li")
      .filter({ has: page.locator('a[href$="/workshop/compose"]') });
    await expect(other.first()).not.toContainText("Практика зачтена");
    expect(errors).toEqual([]);
    console.log(
      engine.name(),
      "PASS 42 missions, 9 × 2 cards, setup, 20 attempts, synthetic receipt only",
    );
  } finally {
    await browser.close();
  }
}
