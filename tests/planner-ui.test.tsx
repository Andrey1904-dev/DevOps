// @vitest-environment jsdom
import "fake-indexeddb/auto";
import React from "react";
import { beforeEach, afterEach, it, expect } from "vitest";
import { render, screen, cleanup, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import Planner from "../apps/web/src/Planner";
import { db } from "../apps/web/src/storage";
import { dateInTimezone } from "../packages/domain/src";
beforeEach(async () => {
  await db.events.clear();
  await db.settings.clear();
  await db.reviews.clear();
});
afterEach(cleanup);
function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <Planner />
      </BrowserRouter>
    </QueryClientProvider>,
  );
}
it("shows seven daily windows, saves minimal load and voluntary rest without deleting progress", async () => {
  const user = userEvent.setup();
  mount();
  await screen.findByRole("heading", { name: "21 часов на ближайшую неделю" });
  expect(screen.getByLabelText("Режим расписания")).toHaveProperty(
    "value",
    "daily",
  );
  await user.selectOptions(screen.getByLabelText("Базовая нагрузка"), "120");
  const today = dateInTimezone(new Date());
  const input = screen.getByLabelText(
    `${today} · минут (0 — добровольный отдых)`,
  );
  await user.clear(input);
  await user.type(input, "0");
  await user.click(
    screen.getByRole("button", { name: "Сохранить расписание" }),
  );
  await screen.findByText(
    "Расписание сохранено. Пропуски не создают учебного долга или штрафа.",
  );
  expect((await db.settings.get("schedule"))?.value).toMatchObject({
    mode: "daily",
    dailyMinutes: 120,
    overrides: { [today]: 0 },
  });
  expect(
    screen.getByText("Добровольный отдых. Прогресс и XP сохранены."),
  ).toBeTruthy();
});
it("loads an existing 2/2 schedule as the optional legacy mode", async () => {
  await db.settings.put({
    id: "schedule",
    value: {
      cycleStart: "2026-11-30",
      timezone: "Asia/Yekaterinburg",
      workMinutes: 90,
      offMinutes: 180,
    },
  });
  mount();
  await waitFor(() =>
    expect(screen.getByLabelText("Режим расписания")).toHaveProperty(
      "value",
      "shift",
    ),
  );
  expect(screen.getByLabelText("Рабочая смена, минут")).toHaveProperty(
    "value",
    "90",
  );
});
