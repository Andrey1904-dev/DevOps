import { useState, useEffect } from "react";
import { z } from "zod";
import { account, cloud } from "./session";

const status = z.object({
  linked: z.boolean(),
  pending: z.boolean().optional(),
  enabled: z.boolean().optional(),
  bot: z
    .string()
    .regex(/^[A-Za-z0-9_]{5,32}$/)
    .nullable()
    .optional(),
  code: z
    .string()
    .regex(/^[a-f0-9]{32}$/)
    .optional(),
});

export function TelegramLink() {
  const [info, set] = useState<z.infer<typeof status>>();
  const [busy, block] = useState(false);
  const [message, tell] = useState("");
  useEffect(() => {
    void ask("status");
  }, []);
  if (!account) return null;
  async function ask(action: "status" | "issue" | "unlink") {
    if (busy || !account || !cloud) return;
    block(true);
    tell("");
    set(undefined);
    try {
      if ((await cloud.auth.getUser()).data.user?.id !== account.id)
        throw Error();
      const { data, error } = await cloud
        .rpc("nexus_telegram", { action })
        .abortSignal(AbortSignal.timeout(7000));
      if (error) throw error;
      set(status.parse(data));
      if (action === "unlink")
        tell("Привязка и код отменены. Уведомления отключены.");
    } catch {
      tell(
        "Связь с Telegram не подтверждена. Проверь статус позже. Уроки доступны независимо от бота.",
      );
    } finally {
      block(false);
    }
  }
  return (
    <section className="bot-panel">
      <strong>Telegram</strong> ·{" "}
      {info?.linked ? "Подключён" : info ? "Не подключён" : "Статус уточняется"}
      {info?.bot && (
        <a href={"https://t.me/" + info.bot} target="_blank" rel="noreferrer">
          Открыть бота ↗
        </a>
      )}
      <details open>
        <summary>Управление привязкой</summary>
        {info?.linked ? (
          <p>
            Telegram подключён. Уведомления{" "}
            {info.enabled ? "включены" : "выключены или на паузе"}.
          </p>
        ) : info?.bot ? (
          <>
            {info.code ? (
              <p>
                Код на 5 минут. Открой личный чат с @{info.bot} и отправь только
                ему эту команду. Никому её не пересылай.
              </p>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void ask("issue")}
              >
                {info.pending ? "Заменить код" : "Получить код привязки"}
              </button>
            )}
            {info.code && (
              <code style={{ overflowWrap: "anywhere", userSelect: "all" }}>
                /start {info.code}
              </code>
            )}
          </>
        ) : (
          info &&
          !message && (
            <p>Бот сейчас недоступен. Код можно получить после запуска.</p>
          )
        )}
        {info && (info.linked || info.code || info.pending) && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void ask("unlink")}
          >
            Отвязать Telegram и отменить код
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => void ask("status")}
        >
          Проверить привязку
        </button>
        <p aria-live="polite">{busy ? "Проверяем…" : message}</p>
      </details>
    </section>
  );
}
