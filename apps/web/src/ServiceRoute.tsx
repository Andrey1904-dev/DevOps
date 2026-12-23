import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import topics from "../../../content/service-route.json";
import { db } from "./storage";

const labels = ["Теория", "Мини-тест", "Практика", "Экзамен"];
const key = (id: string) => "workshop:v1:" + id;
type Topic = (typeof topics)[number];

export function TopicLink({ lesson }: { lesson: string }) {
  const topic = topics.find((t) => t.lesson === lesson);
  return topic ? (
    <Link className="button secondary" to={"/workshop/" + topic.id}>
      Четыре шага · {topic.title}
    </Link>
  ) : null;
}

const trailKey = "workshop-trail:v1";
function trailOf(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((id) => topics.some((t) => t.id === id))
    : [];
}

function useSteps() {
  return useQuery({
    queryKey: ["workshop"],
    queryFn: async () => {
      const [trail, ...saved] = await db.settings.bulkGet([
        trailKey,
        ...topics.map((t) => key(t.id)),
      ]);
      const steps = saved.map((row) =>
        typeof row?.value === "number" ? row.value : 0,
      );
      const history = trailOf(trail?.value).map((id) =>
        topics.findIndex((t) => t.id === id),
      );
      const open = steps
        .map((step, i) => (step < 4 ? i : -1))
        .filter((i) => i >= 0);
      const pending = [
        ...new Set([...history.filter((i) => steps[i] < 4), ...open]),
      ];
      return { steps, pending };
    },
  });
}

export function TopicList() {
  const { data, error } = useSteps();
  if (error) return <p role="alert">Не удалось загрузить шаги практикума.</p>;
  if (!data) return <p>Загружаем этапы…</p>;
  const { steps, pending } = data;
  const [current, next] = pending;
  const passed = steps.filter((s) => s === 4).length;
  return (
    <section>
      <h1>Путь сервиса NEXUS</h1>
      <p>
        У каждого навыка свои теория, мини-тест, практика и экзамен. Затем
        запусти сервис в терминале и передай смену. Учебные ответы не
        подтверждают запуск Linux и не дают XP.
      </p>
      <p>
        <strong>
          Сдано мини-экзаменов на учебных данных — {passed} из {topics.length}
        </strong>
      </p>
      {current !== undefined ? (
        <>
          <p>
            Сейчас — {topics[current].title} · {labels[steps[current]]}
          </p>
          <Link
            className="button secondary"
            to={"/workshop/" + topics[current].id}
          >
            Продолжить · {topics[current].title}
          </Link>
          <p>
            Далее —{" "}
            {next !== undefined
              ? topics[next].title
              : "запуск сервиса в терминале"}
          </p>
        </>
      ) : (
        <p>Все разборы пройдены. Переходи к запуску ниже.</p>
      )}
      <ol>
        {topics.map((topic, i) => (
          <li key={topic.id} aria-current={i === current ? "step" : undefined}>
            <Link to={"/workshop/" + topic.id}>{topic.title}</Link> · около{" "}
            {topic.minutes} мин · {labels[steps[i]] ?? "экзамен сдан"}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function MiniTopic({ topic }: { topic: Topic }) {
  const pos = topics.indexOf(topic);
  const { data, error } = useSteps();
  const client = useQueryClient();
  const [step, setStep] = useState<number>();
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
  const [hint, setHint] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);
  useEffect(() => {
    let active = true;
    db.transaction("rw", db.settings, async () => {
      const previous = trailOf((await db.settings.get(trailKey))?.value);
      const ordered = [topic.id, ...previous.filter((id) => id !== topic.id)];
      await db.settings.put({ id: trailKey, value: ordered.slice(0, 100) });
    })
      .then(() => client.invalidateQueries({ queryKey: ["workshop"] }))
      .catch(() => {
        if (active) setFeedback("Не удалось запомнить место в маршруте.");
      });
    return () => {
      active = false;
    };
  }, [topic.id, client]);
  if (error) return <p role="alert">Не удалось прочитать сохранённый этап.</p>;
  if (!data) return <p>Открываем мини-тему…</p>;
  const { steps, pending } = data;
  const phase = step ?? steps[pos];
  const example = phase === 2 ? topic.practice : topic.exam;
  function show(n: number) {
    setAnswer("");
    setHint(false);
    setFeedback("");
    setStep(n);
  }
  async function advance() {
    if (busy) return;
    const target = phase + 1;
    setBusy(true);
    try {
      await db.transaction("rw", db.settings, async () => {
        const id = key(topic.id);
        const row = await db.settings.get(id);
        if (Number(row?.value ?? 0) < target)
          await db.settings.put({ id, value: target });
      });
      await client.invalidateQueries({ queryKey: ["workshop"] });
      show(target);
    } catch {
      setFeedback(
        "Не удалось сохранить шаг. Проверь доступ к локальному хранилищу.",
      );
    } finally {
      setBusy(false);
    }
  }
  const next = topics[pending.find((i) => i !== pos) ?? -1];
  return (
    <article className="reading panel workshop">
      <Link to="/workshop">Все мини-темы</Link>
      <h1>{topic.title}</h1>
      <p>Около {topic.minutes} минут · учебные данные</p>
      <ol aria-label="Этапы мини-темы">
        {labels.map((label, i) => (
          <li key={label} aria-current={i === phase ? "step" : undefined}>
            {label}
            {i < phase ? " · пройдено" : i === phase ? " · сейчас" : ""}
          </li>
        ))}
      </ol>
      <h2 aria-live="polite">{labels[phase] ?? "Разбор пройден"}</h2>
      {phase === 0 && (
        <>
          <p>{topic.why}</p>
          <p style={{whiteSpace:"pre-line"}}>
            <strong>Пример. </strong>
            {topic.example}
          </p>
          <button className="button primary" disabled={busy} onClick={advance}>
            Дальше · Мини-тест
          </button>
        </>
      )}
      {phase === 1 && (
        <>
          <p>{topic.question}</p>
          <div className="button-row">
            {topic.choices.map((choice, i) => (
              <button
                className="button secondary"
                disabled={busy}
                key={choice}
                onClick={() =>
                  i === topic.right ? advance() : setFeedback(topic.mistake)
                }
              >
                {choice}
              </button>
            ))}
          </div>
        </>
      )}
      {(phase === 2 || phase === 3) && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const words = answer.trim().split(/\s+/);
            const word = topic.caseInsensitiveWord;
            if (word && words[1]?.toLowerCase() === word) words[1] = word;
            if (words.join(" ") === example[1]) void advance();
            else
              setFeedback(
                phase === 2
                  ? "Пока не совпало. " +
                      (topic.practiceMistake ?? topic.mistake)
                  : "Результат не подтверждён. Проверь свой разбор или вернись к практике.",
              );
          }}
        >
          <p>
            {phase === 2
              ? "Мини-тест пройден. Попробуй на примере."
              : "Новый случай. Реши самостоятельно без подсказок."}
          </p>
          <pre>{example[0]}</pre>
          <label>
            {topic.task}
            <input
              value={answer}
              autoComplete="off"
              disabled={busy}
              onChange={(event) => {
                setAnswer(event.target.value);
                setFeedback("");
              }}
            />
          </label>
          <div className="button-row">
            <button
              className="button primary"
              disabled={!answer.trim() || busy}
            >
              {phase === 2
                ? "Проверить и перейти к экзамену"
                : "Проверить экзамен"}
            </button>
            {phase === 2 ? (
              <button
                disabled={busy}
                className="button secondary"
                type="button"
                onClick={() => setHint(true)}
              >
                Подсказка
              </button>
            ) : (
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                onClick={() => show(2)}
              >
                Вернуться к практике
              </button>
            )}
          </div>
          {hint && phase === 2 && <p>{topic.hint}</p>}
        </form>
      )}
      {feedback && (
        <p role="alert" className="error-box">
          {feedback}
        </p>
      )}
      {phase === 4 && (
        <>
          <p>
            Самостоятельный ответ совпал с учебными данными. Это не проверка
            работающей инфраструктуры.
          </p>
          <Link to={next ? "/workshop/" + next.id : "/workshop"}>
            {next
              ? "Следующая мини-тема · " + next.title
              : "Перейти к запуску сервиса"}
          </Link>
        </>
      )}
      {phase > 0 && (
        <div className="button-row">
          <button
            type="button"
            className="text-button"
            disabled={busy}
            onClick={() => show(0)}
          >
            Повторить с теории
          </button>
        </div>
      )}
      <Link to={"/lesson/" + topic.lesson}>Открыть связанный урок</Link>
    </article>
  );
}

export function TopicPage({ id }: { id?: string }) {
  const topic = topics.find((t) => t.id === id);
  return topic ? (
    <MiniTopic key={topic.id} topic={topic} />
  ) : (
    <Link to="/workshop">К списку мини-тем</Link>
  );
}
