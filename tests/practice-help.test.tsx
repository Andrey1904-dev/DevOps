// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { BlockProgress, TopicPage } from "../browser-release/apps/web/src/ServiceRoute";
import { db } from "../browser-release/apps/web/src/storage";
import topics from "../browser-release/content/service-route.json";
import blocks from "../browser-release/content/first-job.json";
import lessons from "../browser-release/content/lessons/index.json";
import names from "../browser-release/content/lab-names.json";

afterEach(cleanup);

function mount(id?: string) {
  window.scrollTo = () => {};
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        {id ? <TopicPage id={id} /> : <BlockProgress />}
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it("keeps the practice explanation separate from the quiz for every topic", () => {
  for (const t of topics) {
    expect(t.practiceMistake.trim().length).toBeGreaterThan(0);
    expect(t.practiceMistake).not.toBe(t.mistake);
    expect(t.practiceMistake).not.toBe(t.hint);
  }
});

it("resumes practice, distinguishes format and reasoning, hides help on exam", async () => {
  const topic = topics.find(t => t.id === "python")!;
  const id = "workshop:v1:" + topic.id;
  await db.settings.put({ id, value: 2 });
  mount(topic.id);
  const input = await screen.findByRole("textbox");
  const submit = (value: string) => {
    fireEvent.change(input, { target: { value } });
    fireEvent.submit(input.closest("form")!);
  };
  const summary = screen.getByText("Справка · " + topic.reference!.title);
  expect(summary.closest("details")!.open).toBe(false);
  submit("10");
  expect(screen.getByRole("alert").textContent).toContain("формат");
  submit("10 10");
  expect(screen.getByRole("alert").textContent).toContain(topic.practiceMistake);
  expect((await db.settings.get(id))?.value).toBe(2);
  submit(topic.practice[1]);
  await screen.findByText(topic.exam[0]);
  expect(screen.getByText("Проверить результат")).toBeTruthy();
  submit("10");
  expect(screen.getByRole("alert").textContent).toContain("формат");
  submit("10 10");
  expect((await screen.findByRole("alert")).textContent).toContain("не подтверждён");
  expect(screen.queryByText(topic.reference!.body)).toBeNull();
  expect(screen.queryByText(topic.hint)).toBeNull();
  expect(screen.getByText(topic.format)).toBeTruthy();
  expect(topic.format).not.toBe(topic.exam[1]);
  expect((await db.settings.get(id))?.value).toBe(3);
  expect(await db.events.count()).toBe(0);
});

it("links each lab directly and retains the corresponding preparation lesson", async () => {
  mount();
  await screen.findByText(/Этапы первой работы/);
  for (const id of blocks.flatMap(block => block.labs)) {
    const title = names[id as keyof typeof names];
    const lesson = lessons.find(l => l.labIds.includes(id))!;
    expect(screen.getByText(title).getAttribute("href")).toBe("/labs?task=" + id);
    expect(screen.getByLabelText("Урок к заданию «" + title + "»").getAttribute("href"))
      .toBe("/lesson/" + lesson.id);
  }
});
