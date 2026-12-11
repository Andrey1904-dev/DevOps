import { useState, useEffect, useRef, useCallback } from "react";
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
  labId: z.enum([
    "site-recovery",
    "network-loopback",
    "network-final-exam",
    "network-dns-tls",
    "backup-recovery",
    "bash-backup",
    "git-merge",
    "python-report",
    "rest-report",
    "sql-report",
    "automation-exam",
    "ansible-config",
    "compose-release",
    "release-publish",
    "linux-final-exam",
    "process-stall",
    "log-failure",
    "shift-access",
    "identity-report",
    "navigation-files",
    "first-day-files",
    "gennady-legacy",
  ]),
  variantId: z.union([z.enum(["garage", "dispatch","coast","valley"]),z.string().regex(/^sha256:[0-9a-f]{64}$/)]).optional(),
  attemptId: z.string().regex(/^[0-9a-f]{32}$/),
  checkedAt: z.iso.datetime(),
  passed: z.boolean(),
});
export default function LabEvidence() {
  const [message, setMessage] = useState("");
  const qc = useQueryClient();
  const agent = useRef<Window | null>(null);
  const record = useCallback(
    async (input: unknown) => {
      try {
        const r = evidence.parse(input);
        const e = {
          id: "lab:" + r.attemptId,
          type: "lab-checked" as const,
          lessonId: labLessons[r.labId],
          assessmentId: r.labId,
          ...(r.variantId
            ? { variantId: r.variantId }
            : {}),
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
    },
    [qc],
  );
  useEffect(() => {
    function receive(e: MessageEvent) {
      if (
        e.origin === "http://127.0.0.1:4318" &&
        agent.current &&
        e.source === agent.current &&
        e.data?.type === "academy-result"
      )
        void record(e.data.result);
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [record]);
  async function importFile(file?: File) {
    if (!file) return;
    try {
      if (file.size > 65536) throw Error();
      await record(JSON.parse(await file.text()));
    } catch {
      setMessage("Не удалось принять результат лаборатории");
    }
  }
  return (
    <section className="panel">
      <h2>Результат практики</h2>
      <button
        onClick={() => {
          agent.current = window.open(
            "http://127.0.0.1:4318/#" + encodeURIComponent(location.origin),
            "academy-lab",
          );
          if (!agent.current) setMessage("Разреши открытие окна агента");
        }}
      >
        Открыть терминал и задание
      </button>
      <label>
        Загрузи JSON проверки из агента
        <input
          type="file"
          accept=".json"
          onChange={(e) => importFile(e.target.files?.[0])}
        />
      </label>
      <p role="status">{message}</p>
    </section>
  );
}
