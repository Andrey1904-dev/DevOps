import { it, expect } from "vitest";
import {
  initialTicket,
  recordTicketAction,
  mergeTicketStates,
} from "../packages/domain/src/tickets";
const start = {
  id: "one",
  at: "2026-11-30T10:00:00.000Z",
  type: "started" as const,
  text: "Начало",
};
it("requires a started ticket and a real report; no self-certified completion state exists", () => {
  expect(() =>
    recordTicketAction(initialTicket, {
      ...start,
      type: "submitted",
      text: "Отчёт",
    }),
  ).toThrow("Сначала");
  const begun = recordTicketAction(initialTicket, start);
  expect(() =>
    recordTicketAction(begun, {
      ...start,
      id: "two",
      type: "submitted",
      text: " ",
    }),
  ).toThrow();
  const sent = recordTicketAction(begun, {
    ...start,
    id: "two",
    type: "submitted",
    text: "Проверил состояние, сохранил наблюдение.",
  });
  expect(sent.status).toBe("awaiting-review");
  expect(sent.history).toHaveLength(2);
});
it("deduplicates retries and preserves both timelines on restore, rejecting conflicting identities", () => {
  const local = recordTicketAction(initialTicket, start);
  expect(recordTicketAction(local, start)).toBe(local);
  const incoming = recordTicketAction(local, {
    ...start,
    id: "other",
    type: "observation",
    text: "Новая проверка",
  });
  expect(mergeTicketStates(local, incoming).history).toHaveLength(2);
  expect(() =>
    mergeTicketStates(local, {
      ...local,
      history: [{ ...start, text: "Подмена" }],
    }),
  ).toThrow("Конфликт");
});
