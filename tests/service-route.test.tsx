// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { expect, it, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { TopicPage } from "../apps/web/src/ServiceRoute";
import { db } from "../apps/web/src/storage";
import topics from "../content/service-route.json";
import lessons from "../content/lessons/index.json";

afterEach(cleanup);
function open(id: string) {
  window.scrollTo = () => {};
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <TopicPage id={id} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
it.each(topics)(
  "keeps theory, quiz, coached practice and new exam separate for $id",
  async (t) => {
    expect(lessons.some((l) => l.id === t.lesson)).toBe(true);
    expect(t.exam[0]).not.toBe(t.practice[0]);
    expect(t.exam[1]).not.toBe(t.practice[1]);
    const start = open(t.id);
    fireEvent.click(await screen.findByText("Дальше · Мини-тест"));
    fireEvent.click(await screen.findByText(t.choices[1 - t.right]));
    expect(screen.getByRole("alert").textContent).toContain(t.mistake);
    fireEvent.click(screen.getByText(t.choices[t.right]));
    await screen.findByText("Подсказка");
    expect(screen.queryByText(t.hint)).toBeNull();
    fireEvent.click(screen.getByText("Подсказка"));
    expect(screen.getByText(t.hint)).toBeTruthy();
    const submit = (answer: string) => {
      fireEvent.change(screen.getByRole("textbox"), {
        target: { value: answer },
      });
      fireEvent.submit(screen.getByRole("textbox").closest("form")!);
    };
    submit(t.practice[1]);
    await screen.findByText("Проверить экзамен");
    start.unmount();
    open(t.id);
    await screen.findByText("Проверить экзамен");
    expect(screen.queryByText("Подсказка")).toBeNull();
    expect(screen.queryByText(t.hint)).toBeNull();
    submit(t.practice[1]);
    expect(screen.getByRole("alert").textContent).toContain("не подтверждён");
    submit(t.exam[1]);
    await screen.findByRole("heading", { name: "Разбор пройден" });
    expect((await db.settings.get("workshop:v1:" + t.id))?.value).toBe(4);
    expect(await db.events.count()).toBe(0);
  },
);

it("logs → correlate: rejects a corrected path, neighbouring records and an unsupported conclusion", async () => {
  const jump = async (id: string) => {
    await db.settings.delete("workshop:v1:" + id);
    const view = open(id);
    fireEvent.click(await screen.findByText("Дальше · Мини-тест"));
    fireEvent.click(
      await screen.findByText(
        id === "logs" ? "С одним request_id" : "Неизвестно",
      ),
    );
    await screen.findByText("Подсказка");
    return view;
  };
  const submit = (value: string) => {
    const field = screen.getByRole("textbox");
    fireEvent.change(field, { target: { value } });
    fireEvent.submit(field.closest("form")!);
  };
  // Model a learner who finished the preceding topics in this test database.
  await db.settings.clear();
  await db.settings.bulkPut(
    topics
      .slice(
        0,
        topics.findIndex((t) => t.id === "logs"),
      )
      .map((t) => ({ id: "workshop:v1:" + t.id, value: 4 })),
  );
  const logs = await jump("logs");
  submit("L1 /health");
  expect(screen.getByRole("alert").textContent).toContain("отправил клиент");
  submit("L1 /healthz");
  await screen.findByText("Проверить экзамен");
  for (const wrong of ["L5 /ping", "L8 /status", "L6 /Status"]) {
    submit(wrong);
    expect(screen.getByRole("alert").textContent).toContain("не подтверждён");
    expect((await db.settings.get("workshop:v1:logs"))?.value).toBe(3);
  }
  submit("L6 /status");
  const link = await screen.findByText(
    "Следующая мини-тема · Связать записи двух служб",
  );
  expect(link.getAttribute("href")).toBe("/workshop/correlate");
  logs.unmount();
  await jump("correlate");
  submit("Q1 200");
  expect(screen.getByRole("alert").textContent).toContain("название службы");
  submit("Q1 504");
  await screen.findByText("Проверить экзамен");
  for (const wrong of ["Q8 200", "Q8 503", "q8 Неизвестно"]) {
    submit(wrong);
    expect(screen.getByRole("alert").textContent).toContain("не подтверждён");
  }
  submit("Q8   Неизвестно");
  await screen.findByRole("heading", { name: "Разбор пройден" });
});
