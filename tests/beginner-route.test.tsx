// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { App } from "../apps/web/src/main";
import { db } from "../apps/web/src/storage";
import lessons from "../content/lessons/index.json";

afterEach(cleanup);

function mount() {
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
  return () => {
    view.unmount();
    client.clear();
  };
}

it("starts from home, retries with help, resumes the next check and reaches handoff", async () => {
  window.scrollTo = () => {};
  window.history.replaceState({}, "", "/");
  const user = userEvent.setup();
  const close = mount();
  const click = async (name: string | RegExp) =>
    user.click(await screen.findByRole("button", { name }));
  const answer = async (index: number, correct: boolean) => {
    const task = lessons[0].practiceTasks[index];
    const option = task.options.find(
      (o) => task.correctOptionIds.includes(o.id) === correct,
    )!;
    await user.click(
      await screen.findByLabelText(option.text, { exact: true }),
    );
    await click("Проверить ответ");
  };
  await user.click(
    await screen.findByRole("link", { name: "Начать обучение" }),
  );
  await click("Перейти к проверке");
  await answer(0, false);
  await screen.findByText(/Пока не получилось/);
  expect(await db.reviews.count()).toBe(0);
  await click("Получить следующую подсказку");
  await screen.findByText("Подсказки · 1 / 4");
  await answer(0, true);
  await screen.findByRole("button", { name: /Следующее задание/ });
  close();
  db.close();
  await db.open();
  const reopen = mount();
  await click("Продолжить с задания 2");
  await answer(1, true);
  await screen.findByRole("link", { name: /Следующий урок/ });
  await user.click(
    await screen.findByRole("link", { name: "Перейти к практике NEXUS" }),
  );
  await screen.findByRole("heading", { name: /Итоговая практика/ });
  await screen.findByText(/python3 labs\/shift-handoff\/check.py/);
  expect(
    (await db.events.toArray()).map((e) => [e.correct, e.hintLevel]).sort(),
  ).toEqual([
    [false, 0],
    [true, 0],
    [true, 1],
  ]);
  reopen();
  window.history.replaceState({}, "", "/");
  mount();
  await screen.findByText("10 / 100 XP");
  await waitFor(() =>
    expect(
      screen
        .getByRole("link", { name: "Продолжить обучение" })
        .getAttribute("href"),
    ).toBe("/lesson/it-careers"),
  );
}, 15000);

it("walks every short topic through its own exam before the terminal exercise", async () => {
  const { default: topics } = await import("../content/service-route.json");
  const { fireEvent } = await import("@testing-library/react");
  window.scrollTo = () => {};
  window.history.replaceState({}, "", "/");
  await db.settings.clear();
  await db.events.clear();
  await db.reviews.clear();
  const close = mount();
  fireEvent.click(await screen.findByText("Короткий маршрут · NEXUS"));
  fireEvent.click(await screen.findByText("Продолжить · " + topics[0].title));
  for (const [i, t] of topics.entries()) {
    await screen.findByRole("heading", { name: t.title });
    await screen.findByText(t.why);
    // Keep the line breaks in logs and match the complete example verbatim.
    await screen.findByText(t.example, { normalizer: (text) => text });
    fireEvent.click(await screen.findByText("Дальше · Мини-тест"));
    await screen.findByText(t.question);
    if (t.id === "logs") {
      fireEvent.click(await screen.findByText(t.choices[1 - t.right]));
      expect(screen.getByRole("alert").textContent).toContain(t.mistake);
    }
    fireEvent.click(await screen.findByText(t.choices[t.right]));
    for (const [example, action] of [
      [t.practice, "Проверить и перейти к экзамену"],
      [t.exam, "Проверить экзамен"],
    ] as const) {
      await screen.findByText(action);
      if (example === t.exam && i === 6) {
        fireEvent.click(screen.getByText("Все мини-темы"));
        await screen.findByText(
          /Сдано мини-экзаменов на учебных данных — 6 из 12/,
        );
        close();
        db.close();
        await db.open();
        mount();
        await screen.findByText(
          /Сдано мини-экзаменов на учебных данных — 6 из 12/,
        );
        fireEvent.click(await screen.findByText("Продолжить · " + t.title));
        await screen.findByRole("heading", { name: "Экзамен" });
      }
      const button = screen.getByText(action);
      expect(
        screen.getByRole("textbox").closest("form")?.querySelector("pre")
          ?.textContent,
      ).toBe(example[0]);
      expect(screen.queryByText(t.hint)).toBeNull();
      if (example === t.practice) {
        const help = screen.getByText("Подсказка");
        if (t.id === "logs") {
          fireEvent.click(help);
          expect(screen.getByText(t.hint)).toBeTruthy();
        }
      } else {
        expect(screen.queryByText("Подсказка")).toBeNull();
        if (t.id === "logs") {
          fireEvent.change(screen.getByRole("textbox"), {
            target: { value: t.practice[1] },
          });
          fireEvent.click(button);
          expect(screen.getByRole("alert").textContent).toContain(
            "не подтверждён",
          );
        }
      }
      fireEvent.change(screen.getByRole("textbox"), {
        target: { value: example[1] },
      });
      fireEvent.click(button);
    }
    const next = topics[i + 1];
    fireEvent.click(
      await screen.findByText(
        next
          ? "Следующая мини-тема · " + next.title
          : "Перейти к запуску сервиса",
      ),
    );
  }
  await screen.findByText(/Все разборы пройдены/);
  await screen.findByText(/Сдано мини-экзаменов на учебных данных — 12 из 12/);
  expect(await db.events.count()).toBe(0);
  await screen.findByText("python3 labs/service-route/run.py");
  await screen.findByRole("heading", { name: "Финал после мини-экзаменов" });
  await screen.findByRole("heading", { name: /Итоговая практика/ });
}, 20000);

it("resumes the last unfinished skill out of order without giving credit for views", async () => {
  await db.settings.clear();
  window.scrollTo = () => {};
  window.history.replaceState({}, "", "/workshop/logs");
  const user = userEvent.setup();
  const close = mount();
  await user.click(await screen.findByText("Дальше · Мини-тест"));
  await user.click(await screen.findByText("С одним request_id"));
  await screen.findByText("Подсказка");
  close();
  db.close();
  await db.open();
  window.history.replaceState({}, "", "/workshop");
  mount();
  await screen.findByText("Сейчас — Найти ошибку в логах · Практика");
  await screen.findByText("Далее — Описать сбой без догадок");
  await screen.findByText(/Сдано мини-экзаменов на учебных данных — 0 из/);
  await user.click(
    await screen.findByText("Продолжить · Найти ошибку в логах"),
  );
  await screen.findByText("Подсказка");
  expect(screen.queryByText("Проверить экзамен")).toBeNull();
});
