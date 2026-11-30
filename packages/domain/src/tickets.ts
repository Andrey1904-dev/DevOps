import { z } from "zod";
export const ticketActionSchema = z
  .object({
    id: z.string().min(1).max(200),
    at: z.iso.datetime(),
    type: z.enum(["started", "observation", "submitted"]),
    text: z.string().trim().max(10000),
  })
  .strict();
export const ticketStateSchema = z
  .object({
    status: z.enum(["new", "in-progress", "awaiting-review"]),
    history: z.array(ticketActionSchema).max(10000),
  })
  .strict();
export type TicketState = z.infer<typeof ticketStateSchema>;
export type TicketAction = z.infer<typeof ticketActionSchema>;
export const initialTicket: TicketState = { status: "new", history: [] };
export function recordTicketAction(
  state: TicketState,
  action: TicketAction,
): TicketState {
  const value = ticketActionSchema.parse(action);
  const prior = state.history.find((a) => a.id === value.id);
  if (prior) {
    if (JSON.stringify(prior) !== JSON.stringify(value))
      throw new Error("Конфликт события тикета");
    return state;
  }
  if (value.type !== "started" && state.status === "new")
    throw new Error("Сначала возьмите тикет в работу");
  if (value.type !== "started" && !value.text)
    throw new Error("Нужно содержательное наблюдение или отчёт");
  return {
    status:
      value.type === "submitted"
        ? "awaiting-review"
        : state.status === "new"
          ? "in-progress"
          : state.status,
    history: [...state.history, value],
  };
}
export function mergeTicketStates(
  local: TicketState,
  incoming: TicketState,
): TicketState {
  const values = new Map<string, TicketAction>();
  for (const a of [...local.history, ...incoming.history]) {
    const prior = values.get(a.id);
    if (prior && JSON.stringify(prior) !== JSON.stringify(a))
      throw new Error("Конфликт события тикета");
    values.set(a.id, a);
  }
  const history = [...values.values()].sort(
    (a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id),
  );
  return {
    status: history.some((a) => a.type === "submitted")
      ? "awaiting-review"
      : history.some((a) => a.type === "started")
        ? "in-progress"
        : "new",
    history,
  };
}
