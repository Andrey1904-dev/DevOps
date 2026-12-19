import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { useProofs } from "./Proof";
import shift from "../../../content/port-shift.json";
import topics from "../../../content/service-route.json";
import lessons from "../../../content/lessons/index.json";
import labNames from "../../../content/lab-names.json";
import sunset from "./harbor.svg?no-inline";
import { CourseEntry } from "./ServiceRoute";
import { ArrowUpRight, ArrowRight } from "lucide-react";
import "./port-shift.css";

const setting = "nexus:port-shift:mode";
const lab = shift.lab;
const mission = lessons.find((l) => l.labIds.includes(lab))!;
const route = "/port-shift";

export function storyEnabled(plain: boolean) {
  const saved = localStorage.getItem(setting);
  return saved ? saved === "story" : !plain;
}

export function StoryLink() {
  return (
    <Link
      className="text-button"
      to={route}
      onClick={() => localStorage.setItem(setting, "story")}
    >
      Сюжетный режим · Первая смена у порта
    </Link>
  );
}

function useMode(initial?: string) {
  const [mode, setMode] = useState(
    () => localStorage.getItem(setting) ?? initial,
  );
  useEffect(() => {
    if (initial && mode && !localStorage.getItem(setting))
      localStorage.setItem(setting, mode);
  }, [initial, mode]);
  function select(next: "plain" | "story") {
    localStorage.setItem(setting, next);
    setMode(next);
  }
  const toggle = (
    <div role="group" aria-label="Режим смены" className="port-toggle">
      <button
        type="button"
        aria-pressed={mode === "story"}
        onClick={() => select("story")}
      >
        Сюжетный
      </button>
      <button
        type="button"
        aria-pressed={mode === "plain"}
        onClick={() => select("plain")}
      >
        Обычный
      </button>
    </div>
  );
  return { mode, toggle, select };
}

function Voice({ speaker, line }: { speaker: string; line: string }) {
  return (
    <div className={"port-voice port-" + speaker}>
      <div>
        <strong>{shift.people[speaker as keyof typeof shift.people]}</strong>
        <p>{line}</p>
      </div>
    </div>
  );
}

function Ticket({ story }: { story: boolean }) {
  return (
    <div className="port-ticket">
      {story ? (
        <>
          <Voice
            speaker="business"
            line={shift.ticket.effect + " " + shift.ticket.check}
          />
          <Voice speaker="infra" line={shift.ticket.limits} />
        </>
      ) : (
        <p>Пользователь не получает ответ от NEXUS. {shift.ticket.limits}</p>
      )}
      {!story && <p>{shift.ticket.check}</p>}
    </div>
  );
}

function Journal() {
  const { data, isError } = useProofs();
  const proof = data?.find((r) => r.id === "proof:" + lab)?.value;
  const stamp =
    typeof proof === "string" && /^ok:[0-9]{13}$/.test(proof)
      ? Number(proof.slice(3))
      : 0;
  const last = stamp ? { occurredAt: new Date(stamp).toISOString() } : null;
  return (
    <div className="port-log" role="status">
      <strong>Журнал смены</strong>
      <p>
        {isError ? (
          "История недоступна."
        ) : !data ? (
          "Читаем историю…"
        ) : last ? (
          <>
            <time dateTime={last.occurredAt}>
              {new Date(last.occurredAt).toLocaleString("ru-RU")}
            </time>
            {" · "}
            {shift.journal.passed}
          </>
        ) : (
          shift.journal.empty
        )}
      </p>
    </div>
  );
}

// Mounted only around existing content. Mode changes leave the task component in place.
export function PortContext({
  topic,
  task,
}: {
  topic?: string;
  task?: string | null;
}) {
  const { mode, toggle } = useMode("story");
  const note = shift.topics.find((t) => t.id === topic);
  if (!note && task !== lab) return null;
  return (
    <div className="port-context panel">
      <div className="port-tools">
        <Link to={route}>К обзору смены</Link>
        {toggle}
      </div>
      {mode === "story" && note === shift.topics[0] && (
        <>
          <p className="port-role">{shift.intro}</p>
          <Voice speaker="business" line={shift.ticket.effect} />
        </>
      )}
      {mode === "story" && (note ? <Voice {...note} /> : <Ticket story />)}
      {task === lab && <Journal />}
    </div>
  );
}

function Prerequisites({ lesson }: { lesson: string }) {
  const ids = shift.prerequisites.find((l) => l.lesson === lesson)?.ids ?? [];
  return ids.length ? (
    <small>
      Перед этим изучи{" "}
      {ids.map((id) => (
        <Link key={id} to={"/lesson/" + id}>
          «{lessons.find((l) => l.id === id)!.title}»
        </Link>
      ))}
    </small>
  ) : null;
}

function Practice() {
  return (
    <section className="port-practice" id="practice">
      <h2>Практика на Маке · Docker</h2>
      <Prerequisites lesson={mission.id} />
      <p>
        Дойди до блока «Сети и HTTP» и разбери соединение с портом. На странице
        лаборатории получи код для «{labNames[lab as keyof typeof labNames]}».
        Пройди задание на Маке и перенеси квитанцию по инструкции на странице.
        Вернись сюда за записью в журнале.
      </p>
      <Link
        className="button primary"
        to={"/labs?task=" + lab}
        onClick={() => window.scrollTo(0, 0)}
      >
        Открыть лабораторию NEXUS <ArrowUpRight aria-hidden="true" size={18} />
      </Link>
      <Journal />
    </section>
  );
}

export function PortShift({ plain = false }: { plain?: boolean }) {
  const { mode, select } = useMode(plain ? "plain" : "story");
  useEffect(() => {
    if (window.location.hash === "#practice") {
      document.getElementById("practice")?.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
    }
  }, []);
  const cards = shift.topics.map((item) => ({
    ...item,
    topic: topics.find((t) => t.id === item.id)!,
  }));
  if (mode === "plain")
    return (
      <article className="reading panel port-shift">
        <div className="port-tools">
          <Link to="/workshop">К обычному маршруту</Link>
          <StoryLink />
        </div>
        <h1>NEXUS · от запроса до проверки сервиса</h1>
        <Ticket story={false} />
        <h2>Три мини-темы в основном маршруте</h2>
        <ol>
          {cards.map(({ topic }) => (
            <li key={topic.id}>
              <Link to={"/workshop/" + topic.id}>{topic.title}</Link>
              <Prerequisites lesson={topic.lesson} />
            </li>
          ))}
        </ol>
        <Practice />
      </article>
    );
  const leave = () => select("plain");
  return (
    <div className="sunset">
      <header className="port-nav">
        <Link className="port-logo" to="/" aria-label="NEXUS · главная">
          NEXUS
        </Link>
        <nav aria-label="Разделы Academy">
          <Link to="/workshop">Маршрут</Link>
          <a href="#practice">Практика</a>
          <Link to="/career">Прогресс</Link>
        </nav>
        <Link
          className="port-switch"
          to="/"
          onClick={leave}
          aria-label="Сюжет / Обычный · перейти в обычный режим"
        >
          <b>Сюжет</b> / Обычный
        </Link>
      </header>
      <main id="main">
        <section className="port-hero">
          <img
            src={sunset}
            alt="Закат над гаванью Ветролива. У причала горят фонари и видны грузовые краны."
            width="1200"
            height="315"
          />
          <div className="port-copy">
            <h1>
              NEXUS: <span>FROM ZERO</span>
            </h1>
            <p>{shift.title}</p>
            <div className="port-actions">
              <CourseEntry cover />
              <Link to="/" onClick={leave}>
                Без сюжета
              </Link>
            </div>
          </div>
        </section>
        <section className="port-itinerary">
          <h2>Твоя первая смена</h2>
          <ol className="port-cards">
            {cards.map(({ id, title, topic }, i) => (
              <li key={id}>
                <Link
                  to={"/workshop/" + id}
                  className={"port-card port-" + id}
                  aria-describedby={"port-" + id}
                >
                  <span>0{i + 1}</span>
                  {title}
                  <ArrowUpRight size={20} aria-hidden="true" />
                </Link>
                <div id={"port-" + id} className="port-requirement">
                  {topic.title}
                  <Prerequisites lesson={topic.lesson} />
                </div>
              </li>
            ))}
          </ol>
          <p>
            Карточки открывают отдельные темы смены. Чтобы пройти все занятия по
            порядку, включая промежуточные, следуй{" "}
            <Link to="/workshop">
              маршруту <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </p>
        </section>
        <div className="port-brief">
          <section>
            <div className="port-stamp">
              {shift.city} · {shift.time}
            </div>
            <h2>Заявка · {labNames[lab as keyof typeof labNames]}</h2>
            <p>{shift.intro}</p>
            <Ticket story />
          </section>
          <Practice />
        </div>
      </main>
    </div>
  );
}
