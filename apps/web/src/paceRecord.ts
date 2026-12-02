import { z } from "zod";
export const paceRecord=z.object({id:z.string().regex(/^pace:[a-z0-9-]+$/),value:z.object({taskId:z.string().max(180),kind:z.literal("theory"),estimatedMinutes:z.number().positive().max(1440),actualMinutes:z.number().positive().max(1440),completedAt:z.iso.datetime()}).strict()}).strict();
