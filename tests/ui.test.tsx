// @vitest-environment jsdom
import "fake-indexeddb/auto";
import React from "react";
import { it, expect, afterEach, beforeEach } from "vitest";
import { render, screen, cleanup, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { App } from "../apps/web/src/main";
import { db } from "../apps/web/src/storage";
import lessons from "../content/lessons/index.json";
beforeEach(async () => {
  await db.events.clear();
  await db.settings.clear();
  await db.reviews.clear();
  window.history.replaceState({}, "", "/lesson/it-basics");
  window.scrollTo = () => {};
});
afterEach(cleanup);
it("theory → hinted attempt → persisted XP → notes → review, without confirmed practical mastery", async () => {
  const user = userEvent.setup();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>,
  );
  await screen.findByRole("heading", { name: "Что такое IT" });
  await user.click(screen.getByRole("tab", { name: "Проверка понимания" }));
  await user.click(
    screen.getByRole("button", { name: "Получить следующую подсказку" }),
  );
  const task = lessons[0].practiceTasks[0];
  const right = task.options.find((o) => o.id === task.correctOptionIds[0])!;
  await user.click(screen.getByLabelText(right.text, { exact: true }));
  await user.click(screen.getByRole("button", { name: "Проверить ответ" }));
  await screen.findByText("Ответ прошёл проверку");
  const events = await db.events.toArray();
  expect(events).toHaveLength(1);
  expect(events[0]).toMatchObject({
    hintLevel: 1,
    correct: true,
    usedAI: false,
  });
  expect(await db.reviews.count()).toBe(3);
  await user.click(screen.getByRole("tab", { name: "Заметки и наставник" }));
  await user.type(
    screen.getByLabelText("Заметка к уроку"),
    "Данные отличаются от программы.",
  );
  await user.click(screen.getByRole("button", { name: "Сохранить заметку" }));
  await screen.findByRole("button", { name: "Заметка сохранена" });
  expect((await db.settings.get("note:it-basics"))?.value).toBe(
    "Данные отличаются от программы.",
  );
  expect(
    (await db.settings.get("hint:it-basics-check:1.0.0"))?.value ??
      (await db.settings.toArray()).find((s) => s.id.startsWith("hint:"))
        ?.value,
  ).toBe(1);
  view.unmount();
  window.history.replaceState({}, "", "/");
  client.clear();
  render(
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>,
  );
  await screen.findByText("10 / 100 XP");
  await screen.findByText("Проверок пройдено: 1 / 2");
  expect(screen.getByText("0", { selector: ".stat strong" })).toBeTruthy();
  await user.click(screen.getByRole("link", { name: /Повторение/ }));
  await screen.findByText("3 карточек в вашей коллекции");
  await user.click(
    screen.getByRole("button", { name: "Повторить раньше срока" }),
  );
  await user.click(screen.getByRole("button", { name: "Показать ответ" }));
  await user.click(screen.getByRole("button", { name: "Вспомнил(а)" }));
  await waitFor(async () =>
    expect(
      (await db.reviews.toArray()).some((r) => r.state.history.length === 1),
    ).toBe(true),
  );
});

it("saves professional automotive preferences and applies them in the first lesson", async () => {
  window.history.replaceState({}, "", "/settings");
  const user = userEvent.setup();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>,
  );
  await user.selectOptions(screen.getByLabelText("Режим подачи"), "cars");
  await user.selectOptions(
    screen.getByLabelText("Интенсивность юмора"),
    "professional",
  );
  await user.click(screen.getByLabelText("Разрешить ненормативную лексику"));
  await user.selectOptions(
    screen.getByLabelText("Стиль объяснений"),
    "technical",
  );
  await user.click(
    screen.getByRole("button", { name: "Сохранить персонализацию" }),
  );
  await screen.findByText(
    "Персонализация сохранена. Она применяется с первого урока.",
  );
  expect((await db.settings.get("personalization"))?.value).toMatchObject({
    mode: "cars",
    humor: "professional",
    allowProfanity: false,
    explanationStyle: "technical",
  });
  await user.click(screen.getByRole("link", { name: /^Академия$/ }));
  await user.click(screen.getByRole("link", { name: /Что такое IT/ }));
  await screen.findByText(/Рабочий тикет · BAVARIA PERFORMANCE/);
  expect(screen.queryByText(/План «да и хрен с ним»/)).toBeNull();
  await user.click(screen.getByRole("tab", { name: "Проверка понимания" }));
  await user.click(
    screen.getByRole("button", { name: "Получить следующую подсказку" }),
  );
  await user.click(
    screen.getByRole("button", { name: "Другой рабочий контекст" }),
  );
  await screen.findByText(/Рабочий тикет · LS CLOUD/);
  expect(
    screen.getByRole("heading", { name: "Подсказки · 1 / 4" }),
  ).toBeTruthy();
});

it("persists a working ticket report as awaiting manual review without awarding XP", async () => {
  window.history.replaceState({}, "", "/tickets");
  const user = userEvent.setup();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>,
  );
  await user.click(
    await screen.findByRole("button", { name: "Взять в работу" }),
  );
  const area = await screen.findByLabelText("Наблюдение или итоговый отчёт");
  await user.type(
    area,
    "Форма сохраняет введённый текст; причина пока не установлена.",
  );
  await user.click(
    screen.getByRole("button", { name: "Передать отчёт на проверку" }),
  );
  await screen.findByText(
    "Отчёт сохранён и ожидает ручной проверки. Навык и XP автоматически не начислены.",
  );
  expect((await db.settings.get("ticket:it-basics"))?.value).toMatchObject({
    status: "awaiting-review",
  });
  expect(await db.events.count()).toBe(0);
});
