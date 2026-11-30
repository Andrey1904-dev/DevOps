import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import lessons from "../../../content/lessons/index.json";
import missions from "../../../content/personalization/missions.json";
import {
  initialTicket,
  recordTicketAction,
  ticketStateSchema,
  type TicketAction,
} from "../../../packages/domain/src/tickets";
import { parsePersonalization } from "../../../packages/domain/src/personalization";
import {
  selectVariant,
  type Mission,
} from "../../../packages/content-engine/personalization";
import { db } from "./storage";
export default function Tickets() {
  const qc = useQueryClient();
  const [id, setId] = useState("it-basics");
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const { data: settings = [] } = useQuery({
    queryKey: ["ticket-settings"],
    queryFn: () => db.settings.toArray(),
  });
  const { data: events = [] } = useQuery({
    queryKey: ["events"],
    queryFn: () => db.events.toArray(),
  });
  const published = lessons.filter((l) => l.publicationStatus === "published");
  const lesson = published.find((l) => l.id === id) || published[0];
  const profile = parsePersonalization(
    settings.find((s) => s.id === "personalization")?.value,
  );
  const mission = missions.find((m) => m.lessonId === lesson.id) as Mission;
  const variant = selectVariant(mission, profile, published.indexOf(lesson));
  const key = `ticket:${lesson.id}`;
  const state = ticketStateSchema.safeParse(
    settings.find((s) => s.id === key)?.value,
  );
  const record = state.success ? state.data : initialTicket;
  const ready = lesson.prerequisites.every((id) => {
    const prev = lessons.find((l) => l.id === id);
    return prev?.assessmentIds.every((a) =>
      events.some(
        (e) => e.lessonId === id && e.assessmentId === a && e.correct,
      ),
    );
  });
  async function act(type: TicketAction["type"]) {
    setMessage("");
    if (!ready) {
      setMessage(
        "Сначала изучите предварительные материалы. Тикет доступен для чтения.",
      );
      return;
    }
    try {
      await db.transaction("rw", db.settings, async () => {
        const stored = await db.settings.get(key);
        const previous = stored
          ? ticketStateSchema.parse(stored.value)
          : initialTicket;
        const next = recordTicketAction(previous, {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          type,
          text: type === "started" ? "Заявка взята в работу" : text,
        });
        await db.settings.put({ id: key, value: next });
      });
      setText("");
      await qc.invalidateQueries({ queryKey: ["ticket-settings"] });
      setMessage(
        type === "submitted"
          ? "Отчёт сохранён и ожидает ручной проверки. Навык и XP автоматически не начислены."
          : "Запись сохранена",
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Запись не сохранена");
    }
  }
  return (
    <>
      <div className="page-intro">
        <div>
          <div className="eyebrow">NEXUS · РАБОЧИЕ ОБРАЩЕНИЯ</div>
          <h1>Центр тикетов</h1>
          <p>
            Факты → гипотеза → действие → проверка → отчёт. Все организации
            вымышлены.
          </p>
        </div>
      </div>
      <label className="ticket-select">
        Учебная заявка
        <select
          value={lesson.id}
          onChange={(e) => {
            setId(e.target.value);
            setMessage("");
            setText("");
          }}
        >
          {published.map((l, i) => (
            <option
              key={l.id}
              value={l.id}
            >{`NX-${String(i + 1).padStart(3, "0")} · ${l.title}`}</option>
          ))}
        </select>
      </label>
      <section className="panel form-panel">
        <span className="label">
          {`NX-${String(published.indexOf(lesson) + 1).padStart(3, "0")}`} · P4
          · ЗАПРОС СОТРУДНИКА · {variant.organization}
        </span>
        <h2>{variant.title}</h2>
        <p>
          <strong>Инициатор:</strong> {variant.character}
        </p>
        <p>{variant.businessReason}</p>
        <p>
          <strong>Симптомы и исходные данные:</strong> {variant.prompt}
        </p>
        <p>
          <strong>Необходимые знания:</strong>{" "}
          {lesson.prerequisites
            .map((id) => lessons.find((l) => l.id === id)?.title)
            .join("; ") || "Начинаем с нуля"}
        </p>
        <p>
          <strong>Допустимые инструменты:</strong>{" "}
          {mission.allowedTools.join("; ")}
        </p>
        <p>
          <strong>Критерии решения:</strong>{" "}
          {mission.objectiveCriteria.join(" ")}
        </p>
        <p>
          Статус:{" "}
          {record.status === "new"
            ? "новая"
            : record.status === "in-progress"
              ? "в работе"
              : "ожидает ручной проверки"}
        </p>
        <Link className="button secondary" to={`/lesson/${lesson.id}`}>
          Открыть материал и объективные проверки
        </Link>
        <div className="button-row">
          <button
            className="button primary"
            disabled={!ready || record.status !== "new"}
            onClick={() => act("started")}
          >
            Взять в работу
          </button>
        </div>
        {!ready && (
          <p>
            Нужны предварительные уроки. Никаких штрафов и искусственной
            срочности.
          </p>
        )}
        {record.status !== "new" && (
          <>
            <label>
              Наблюдение или итоговый отчёт
              <textarea
                rows={6}
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={10000}
                placeholder="Что наблюдал(а), что проверил(а), какой результат получил(а), где использовал(а) помощь?"
              />
            </label>
            <div className="button-row">
              <button
                className="button secondary"
                disabled={!text.trim()}
                onClick={() => act("observation")}
              >
                Сохранить наблюдение
              </button>
              <button
                className="button primary"
                disabled={!text.trim()}
                onClick={() => act("submitted")}
              >
                Передать отчёт на проверку
              </button>
            </div>
          </>
        )}
        <p role="status">{message}</p>
        <h3>История действий</h3>
        {record.history.length ? (
          <ol className="ticket-history">
            {record.history.map((a) => (
              <li key={a.id}>
                <time dateTime={a.at}>
                  {new Intl.DateTimeFormat("ru", {
                    dateStyle: "short",
                    timeStyle: "short",
                  }).format(new Date(a.at))}
                </time>
                <p>{a.text}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p>Действий пока нет. История не заполняется автоматически.</p>
        )}
      </section>
    </>
  );
}
