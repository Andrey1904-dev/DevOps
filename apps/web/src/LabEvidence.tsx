import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { db } from "./storage";
import { mergeEvents, labLessons } from "../../../packages/domain/src";
const evidence = z.object({
  schemaVersion: z.literal(1),
  source: z.literal("personal-local-agent"),
  independentCertification: z.literal(false),
  status: z.literal("checked"),
  labVersion: z.literal("1.0.0"),
  labId: z.enum(["navigation-files", "first-day-files", "gennady-legacy"]),
  attemptId: z.string().regex(/^[0-9a-f]{32}$/),
  checkedAt: z.iso.datetime(),
  passed: z.boolean(),
});
export default function LabEvidence() {
  const [message, setMessage] = useState("");
  const qc = useQueryClient();
  async function record(file?: File) {
    if (!file) return;
    try {
      if (file.size > 65536) throw Error();
      const r = evidence.parse(JSON.parse(await file.text()));
      const e = {
        id: "lab:" + r.attemptId,
        type: "lab-checked" as const,
        lessonId: labLessons[r.labId],
        assessmentId: r.labId,
        occurredAt: r.checkedAt,
        correct: r.passed,
        hintLevel: 0 as const,
        usedAI: false,
        lessonVersion: r.labVersion,
      };
      await db.transaction("rw", db.events, async () => {
        const old = await db.events.get(e.id);
        mergeEvents(old ? [old] : [], [e]);
        await db.events.put(e);
      });
      await qc.invalidateQueries({ queryKey: ["events"] });
      setMessage(
        r.passed
          ? "Практика зачтена"
          : "Попытка сохранена. Проверь задание ещё раз",
      );
    } catch {
      setMessage("Не удалось принять результат лаборатории");
    }
  }
  return (
    <section className="panel">
      <h2>Результат практики</h2>
      <label>
        Загрузи JSON проверки из агента
        <input
          type="file"
          accept=".json"
          onChange={(e) => record(e.target.files?.[0])}
        />
      </label>
      <p role="status">{message}</p>
    </section>
  );
}
