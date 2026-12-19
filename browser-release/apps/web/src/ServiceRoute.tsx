import { PortContext } from "./PortShift";
import { JuniorLinks } from "./Junior";
import { trainingFiles, hasEvidence } from "./TrainingFiles";
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import topics from "../../../content/service-route.json";
import blocks from "../../../content/first-job.json";
import lessons from "../../../content/lessons/index.json";
import { db } from "./storage";

import {labName, Practice, useProofs} from "./Proof";
function TopicPractice({lesson}:{lesson:string}){
  return <Practice ids={lessons.find(l=>l.id===lesson)?.labIds ?? []}/>;
}
const labels = ["Теория", "Мини-тест", "Практика", "Экзамен"];
const key = (id: string) => "workshop:v1:" + id;
type Topic = (typeof topics)[number];

export function TopicLink({ lesson }: { lesson: string }) {
  const related = topics.filter((t) => t.lesson === lesson);
  return related.map(topic => (
    <Link key={topic.id} className="button secondary" to={"/workshop/" + topic.id}>
      Четыре шага · {topic.title}
    </Link>
  ));
}

const trailKey = "workshop-trail:v1";
function trailOf(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((id) => topics.some((t) => t.id === id) || lessons.some(l => "lesson-" + l.id === id))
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
      const visits = trailOf(trail?.value);
      const history = visits.map((id) =>
        topics.findIndex((t) => t.id === id),
      );
      const open = steps
        .map((step, i) => (step < 4 ? i : -1))
        .filter((i) => i >= 0);
      const pending = [
        ...new Set([...history.filter((i) => i >= 0 && steps[i] < 4), ...open]),
      ];
      return { steps, pending, visits };
    },
  });
}

export function useVisit(id: string) {
  const client = useQueryClient();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    db.transaction("rw", db.settings, async () => {
      const previous = trailOf((await db.settings.get(trailKey))?.value);
      const ordered = [id, ...previous.filter(item => item !== id)];
      await db.settings.put({ id: trailKey, value: ordered.slice(0, 100) });
    }).then(() => client.invalidateQueries({ queryKey: ["workshop"] }))
      .catch(() => setFailed(true));
  }, [id, client]);
  return failed;
}

export function CourseEntry({ cover = false }: { cover?: boolean } = {}) {
  const { data, error } = useSteps();
  const events = useQuery({ queryKey: ["events"], queryFn: () => db.events.toArray() });
  if (error || events.error) return <Link to="/workshop">Открыть маршрут без рекомендации</Link>;
  if (!data || !events.data) return <p>Проверяем сохранённое место…</p>;
  const { visits, pending, steps } = data;
  const done = new Set(events.data.filter(e => e.correct).map(e => e.assessmentId));
  // Profiles created before lesson visits were tracked still have dated quiz attempts.
  const legacy = !visits.length && !steps.some(Boolean)
    ? events.data.filter(e => e.type === "quiz-submitted")
      .sort((a,b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt))
      .map(e => "lesson-" + e.lessonId)
    : [];
  const recent = [...visits, ...legacy].find(id => {
    const lesson = lessons.find(l => "lesson-" + l.id === id);
    return lesson ? lesson.assessmentIds.some(a => !done.has(a)) : topics[pending[0]]?.id === id;
  });
  const lesson = lessons.find(l => "lesson-" + l.id === recent);
  const remaining = lesson?.practiceTasks.findIndex(t => !done.has(t.id)) ?? -1;
  const resume = remaining > 0 ? "?task=" + (remaining + 1) : "";
  const topic = topics[pending[0]];
  const started = visits.length || events.data.length || steps.some(Boolean);
  const to = lesson ? "/lesson/" + lesson.id + resume :
    topic ? "/workshop/" + topic.id : "/labs";
  if (cover) return <Link className="port-start" to={started ? to : "/port-shift?scene=3-start"}>{started ? "Продолжить" : "Начать обучение"}</Link>;
  return <>
    {!started && <p>Первый урок проходит в браузере без Docker и виртуальной машины. Локальная Academy с Docker понадобится для живых лабораторий Linux.</p>}
    <h2>{lesson?.title ?? topic?.title ?? "Практика на сервисе"}</h2>
    <p>{lesson ? "Материал из каталога · продолжи с первого нерешённого задания" :
      topic ? labels[steps[pending[0]]] + " · около " + topic.minutes + " мин · учебные данные" :
      "Разборы завершены. Узнай, как перейти к практике Linux на своём компьютере."}</p>
    <Link className="button primary" to={to}>{started ? "Продолжить" : "Начать"}</Link>
    <div className="button-row"><Link className="text-button" to="/workshop">Все этапы и лаборатории</Link> · {topics.length} мини-тем</div>
  </>;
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
        Начни с жалобы на сайт. Найди рабочую папку, прочитай настройки и проверь запрос по журналу. У каждого навыка есть мини-экзамен. Затем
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
        <p>Все разборы пройдены. Настоящий сервис запускается отдельно на своём компьютере.</p>
      )}
      <p>Материалы каталога доступны из каждого разбора. После блока открой нужное задание по названию. Рядом есть ссылка на урок для подготовки. Без Docker можно продолжить разборы, практический зачёт останется открытым.</p>
      <p><Link to="/labs">Как перейти к локальной практике Linux</Link></p>
      <p>В браузере — 42 мини-темы. В полной Academy на Маке — 20 лабораторий и 9 заданий Junior в соответствующих блоках. Номера заданий совпадают с локальной версией. Для каждого указаны среда и способ проверки. Квитанции Junior учитываются отдельно. Прогресс хранится раздельно, возвращайся на Pages в этот же профиль.</p>
      <BlockProgress />
    </section>
  );
}

export function FilePreparation() {
  return <p>Перед первой файловой лабораторией «{labName("first-day-files")}» пройди по порядку{" "}
    <Link to="/lesson/files-create">создание файлов и каталогов</Link>,{" "}
    <Link to="/lesson/files-copy-move">копирование и перемещение</Link>, затем{" "}
    <Link to="/lesson/files-read-delete">чтение и безопасное удаление</Link>.
  </p>;
}

function LabLink({ id }: { id: string }) {
  return <Link to={"/labs?task=" + id}>{labName(id)}</Link>;
}

export function BlockProgress({ interview = false }: { interview?: boolean }) {
  const { data } = useSteps();
  const events = useQuery({ queryKey: ["events"], queryFn: () => db.events.toArray() });
  const proofs = useProofs();
  useEffect(() => {
    if (data && events.data && location.hash.startsWith("#block-"))
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [data, events.data]);
  const passed = new Set(proofs.data?.filter(r=>String(r.value).startsWith("ok:")).map(r=>r.id.slice(6)));
  if (events.error || proofs.error) return <p role="alert">Не удалось загрузить результаты практики.</p>;
  if (!data || !events.data) return null;
  return <>
    <h2>{interview ? "Первая работа · подготовка к защите" : "Этапы первой работы"}</h2>
    <p>Мини-экзамены проверяют разбор данных. Зачёт лаборатории виден у связанных мини-тем. Он не закрывает мини-экзамен. Подписанную квитанцию можно импортировать в разделе «Лаборатории». Самостоятельность и объяснение решений обсуждаются на защите.</p>
    {blocks.map((block, number) => {
      const items = topics.map((topic, index) => ({ topic, index }))
        .filter(({topic}) => block.topics.includes(topic.id));
      const missing = items.filter(({index}) => data.steps[index] !== 4);
      const lesson = lessons.find(l => l.id === block.question)!;
      return <section id={"block-" + block.topics.at(-1)} key={block.question}>
        <h3>{number + 1}. {block.title}</h3>
        <p>{block.outcome}</p>
        <strong>Разборы · {items.length - missing.length} из {items.length}</strong>
        <ol>
          {items.map(({topic, index}) => <li key={topic.id} aria-current={index === data.pending[0] ? "step" : undefined}>
            <Link to={"/workshop/" + topic.id}>{topic.title}</Link> · {topic.minutes} мин · {labels[data.steps[index]] ?? "экзамен сдан"}<TopicPractice lesson={topic.lesson}/>
          </li>)}
        </ol>
        <JuniorLinks after={block.topics.at(-1)!} />
        {block.labs.length > 0 && <>
          <Link to="/labs">О локальной практике</Link>
          {block.labs.includes("first-day-files") && <FilePreparation />}
          <ul>{block.labs.map(id => {
            const source = lessons.find(l => l.labIds.includes(id))!;
            return <li key={id}><LabLink id={id} /> · {passed.has(id) ? "Практика зачтена" : "нужна практика"} ·{" "}
              <Link to={"/lesson/" + source.id} aria-label={"Урок к заданию «" + labName(id) + "»"}>Урок</Link></li>;
          })}</ul>
        </>}
        {interview && <p><strong>Объясни вслух. </strong>{lesson.interviewQuestions[0]} Приведи пример из своего задания, опиши ошибку и способ повторной проверки.</p>}
      </section>;
    })}
    <p>Kubernetes, Terraform и дальнейшая специализация не входят в этот выпуск.</p>
    <Link to={interview ? "/workshop" : "/career"}>{interview ? "К маршруту" : "Подготовиться к собеседованию"}</Link>
  </>;
}

function shuffle(choices: string[]) {
  const order = [...choices];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

function QuizChoices({ topic, busy, onCorrect, onMistake }: {
  topic: Topic;
  busy: boolean;
  onCorrect: () => void;
  onMistake: () => void;
}) {
  const [order, setOrder] = useState(() => shuffle(topic.choices));
  function choose(choice: string) {
    if (choice === topic.choices[topic.right]) return onCorrect();
    onMistake();
    const next = shuffle(topic.choices);
    if (next.every((value, i) => value === order[i])) next.push(next.shift()!);
    setOrder(next);
  }
  return <div className="button-row">
    {order.map(choice => (
      <button className="button secondary" disabled={busy} key={choice}
        onClick={() => choose(choice)}>{choice}</button>
    ))}
  </div>;
}

export function MiniTopic({ topic }: { topic: Topic }) {
  const pos = topics.indexOf(topic);
  const { data, error } = useSteps();
  const client = useQueryClient();
  const [step, setStep] = useState<number>();
  const [output, setOutput] = useState("");
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
  const [hint, setHint] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);
  const visitFailed = useVisit(topic.id);
  if (error) return <p role="alert">Не удалось прочитать сохранённый этап.</p>;
  if (!data) return <p>Открываем мини-тему…</p>;
  const { steps, pending } = data;
  const phase = step ?? steps[pos];
  const isCommand = topic.files && /^(pwd|ls|cat|tail|grep|ps|id)(\s|$)/.test(answer.trim());
  const example = phase === 2 ? topic.practice : topic.exam;
  function show(n: number) {
    setOutput("");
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
  const block = blocks.find(b => b.topics.at(-1) === topic.id);
  const next = topics[pending.find((i) => i !== pos) ?? -1];
  return (
    <article className="reading panel workshop">
      <PortContext topic={topic.id} phase={phase}/>
      <Link to="/workshop">Все мини-темы</Link>
      <h1>{topic.title}</h1><TopicPractice lesson={topic.lesson}/>
      {visitFailed && <p role="alert">Не удалось запомнить место в маршруте.</p>}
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
      {(phase === 0 || phase === 2) && topic.reference && (
        <details className="topic-reference">
          <summary>Справка · {topic.reference.title}</summary>
          <p>{topic.reference.body}</p>
        </details>
      )}
      {phase === 0 && (
        <>
          <p>{topic.why}</p>
          <p>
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
          <QuizChoices topic={topic} busy={busy} onCorrect={advance}
            onMistake={() => setFeedback(topic.mistake)} />
        </>
      )}
      {(phase === 2 || phase === 3) && (
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy) return;
            if (isCommand) {
              const result = trainingFiles(phase === 3)(answer);
              setOutput(previous => topic.id === "process-groups" && previous
                ? [...new Set([...previous.split("\n\n"), result])].join("\n\n")
                : result);
              setAnswer("");
              setFeedback("");
              return;
            }
            const words = answer.trim().split(/\s+/);
            const word = topic.caseInsensitiveWord;
            if (word && words[1]?.toLowerCase() === word) words[1] = word;
            const submitted = words.join(" ");
            if (phase === 3) {
              setBusy(true);
              try {
                const bytes = new TextEncoder().encode(topic.id + "\n" + submitted);
                const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
                if (Array.from(digest, n => n.toString(16).padStart(2, "0")).join("") !== example[1]) {
                  setFeedback("Результат не подтверждён. Проверь свой разбор или вернись к практике.");
                  return;
                }
              } catch {
                setFeedback("Проверка недоступна. Открой Academy по HTTPS или на локальном адресе.");
                return;
              } finally {
                setBusy(false);
              }
            }
            if (topic.files && !hasEvidence(topic.id, output, phase === 3 ? submitted : example[1], phase === 3)) {
              setFeedback(phase === 2 && output
                ? "Вывод пока не подходит для проверки. Сверь команду и путь с заданием. Если нужно, открой подсказку."
                : "Сначала получи вывод для задания в учебном терминале.");
              return;
            }
            if (phase === 3 || submitted === example[1]) {
              void advance();
            } else {
              const fields = example[1].split(" ").length;
              setFeedback(words.length !== fields
                ? `Проверь формат ответа. Требуется значений — ${fields}, в ответе — ${words.length}.` +
                  (fields > 1 ? " Раздели их пробелами." : " Введи только запрошенное значение.")
                : "Пока не совпало. " + topic.practiceMistake);
            }
          }}
        >
          <p>
            {phase === 2
              ? <span role="status">Мини-тест пройден. {topic.mistake} Попробуй на примере.</span>
              : "Новый случай. Реши самостоятельно без подсказок."}
          </p>
          <pre>{example[0]}</pre>
          {topic.files && (
            <>
              <p>Учебный терминал в браузере. Введи команду и нажми Enter.
                Затем отправь ответ в том же поле. Файлы компьютера недоступны.</p>
              <output style={{ whiteSpace: "pre-wrap" }}>{output}</output>
            </>
          )}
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
              {isCommand
                ? "Выполнить"
                : phase === 2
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
            Ответ совпал с учебными данными. Работа в реальной среде
            проверяется отдельно.
          </p>
          {block && <JuniorLinks after={topic.id} />}
          {block && block.labs.length > 0 && (
            <>
              <h3>Практика блока · {block.title}</h3>
              <ul>{block.labs.map(id => <li key={id}><LabLink id={id} /></li>)}</ul>
            </>
          )}
          <Link to={next ? "/workshop/" + next.id : "/workshop"}>
            {next
              ? "Следующая мини-тема · " + next.title
              : "Вернуться к итогам маршрута"}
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
