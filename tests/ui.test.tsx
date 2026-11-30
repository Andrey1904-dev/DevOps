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
  await screen.findByText("Понимание темы проверено");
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
