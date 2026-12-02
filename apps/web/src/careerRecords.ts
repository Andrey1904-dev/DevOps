import { z } from "zod";

export const applicationStatuses = [
  "Выбрана",
  "Отклик отправлен",
  "Собеседование",
  "Оффер",
  "Закрыта",
] as const;
const updatedAt = z.iso.datetime({ offset: true });
const draft = z.object({ text: z.string().max(24000), updatedAt }).strict();
const application = z
  .object({
    company: z.string().trim().min(1).max(150),
    position: z.string().trim().min(1).max(200),
    source: z.string().trim().min(1).max(1000),
    region: z.string().max(150),
    pay: z.string().max(120),
    requirements: z.string().max(2000),
    date: z.iso.date(),
    status: z.enum(applicationStatuses),
    updatedAt,
  })
  .strict();
export const careerRecord = z.union([
  z
    .object({
      id: z
        .string()
        .regex(
          /^career:(resume:(sysadmin|devops)|project:(handoff|incident)|interview:[a-z0-9-]+:[0-9]+)$/,
        )
        .max(180),
      value: draft,
    })
    .strict(),
  z
    .object({
      id: z.string().regex(/^career:application:[0-9a-f-]{36}$/),
      value: application,
    })
    .strict(),
]);
export type CareerRecord = z.infer<typeof careerRecord>;
export type Application = z.infer<typeof application>;
