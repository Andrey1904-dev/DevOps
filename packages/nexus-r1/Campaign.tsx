import {profileKey} from "./profileKeys";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigationType, useLocation } from "react-router-dom";
import {
  Store,
  KeyRound,
  Waves,
  Truck,
  FileSpreadsheet,
  Landmark,
  RadioTower,
  ArrowRight,
} from "lucide-react";
import {
  story,
  missions,
  scenes,
  labsFor,
  readBookmark,
  modeKey,
  bookmarkKey,
  type Chapter,
  type Line,
  type Scene,
  type Progress,
} from "./model";
import sunset from "./art/cover.png";
import "./cover.css";
import "./campaign.css";

const route = "/port-shift";
const chapterUrl = (c: Chapter) => route + "?chapter=" + c.number + "#map";
const sceneUrl = (s: Scene) => route + "?scene=" + s.id;
const missionUrl = (id: string) => "/workshop/" + id;
const labUrl = (id: string) => "/labs?task=" + id;
const icons = [
  Store,
  KeyRound,
  Waves,
  Truck,
  FileSpreadsheet,
  Landmark,
  RadioTower,
];
const num = (n: number) => String(n).padStart(2, "0");
const read = (key: string) => {
  try {
    return localStorage.getItem(profileKey(key));
  } catch {
    return null;
  }
};
let temporaryMode: string | undefined;
function write(key: string, value: string) {
  try {
    localStorage.setItem(profileKey(key), value);
  } catch {
    if (key === modeKey) temporaryMode = value;
  }
}
export function storyEnabled(plain = false) {
  const v = temporaryMode ?? read(modeKey);
  return v === "story" || (v !== "plain" && !plain);
}
function setMode(story: boolean) {
  write(modeKey, story ? "story" : "plain");
}
export function StoryLink() {
  return (
    <Link className="text-button" to={route} onClick={() => setMode(true)}>
      Сюжетный режим · NEXUS: From Zero
    </Link>
  );
}

function Script({ lines }: { lines: Line[] }) {
  return (
    <>
      {lines.map(({ who, text }, i) => {
        const photo = who.startsWith("Лусия")
          ? "lucia"
          : who === "Рауль"
            ? "raul"
            : who === "Джейсон"
              ? "jason"
              : "";
        return who ? (
          <div className={"r1-speech " + photo} key={i}>
            <span aria-hidden="true">{photo ? "" : who[0]}</span>
            <div>
              <strong>{who}</strong>
              <p>{text}</p>
            </div>
          </div>
        ) : (
          <p key={i}>{text}</p>
        );
      })}
    </>
  );
}

function Journal({ p }: { p: Progress }) {
  return (
    <section className="port-log" role="status" id="journal">
      <h2>Журнал Джейсона</h2>
      <p>
        Мини-экзамены · {p.done.size}/42 ·  Лаборатории · {p.labs.size}/20
      </p>
      {p.job ? (
        <p>
          По сюжету · {p.job.position} · {p.job.rate} в месяц
        </p>
      ) : (
        <p>Пока без подтверждённой должности.</p>
      )}
      {p.level === 7 && (
        <p>
          Предложен внутренний отбор · 112 000 ₽ по условиям вакансии.
          Назначения ещё нет.
        </p>
      )}
      <small>
        Все суммы в истории вымышлены. Просмотр сцен не даёт зачётов.
      </small>
      {p.labs.size > 0 && (
        <details>
          <summary>Принятые проверки</summary>
          <ul>
            {story.labs.map((l) => {
              const date = p.labs.get(l.id);
              return (
                date && (
                  <li key={l.id}>
                    <Link to={labUrl(l.id)}>{l.title}</Link> ·{" "}
                    <time dateTime={date}>
                      {new Date(date).toLocaleString("ru-RU")}
                    </time>
                  </li>
                )
              );
            })}
          </ul>
        </details>
      )}
    </section>
  );
}

function Ending({ p, pages }: { p: Progress; pages: boolean }) {
  return (
    <section className="r1-end">
      <h2>Защита NEXUS</h2>
      <p>
        Выпуск и откат · {p.portfolio ? "подтверждены" : "ждут проверки"}.
        Незнакомый инцидент · {p.incident ? "подтверждён" : "ждёт проверки"}.
        Защита · {p.defense ? "записан зачёт" : "нет зачёта"}.
      </p>
      <p>
        {pages
          ? "Для инцидента нужны обе квитанции задания №7. Вынеси проект и журнал на отдельную защиту."
          : "Для инцидента подойдёт принятый отчёт на Mac или в Linux. Защиту оценивает человек."}
      </p>
      {pages && (
        <Link to="/labs?junior=7">Задание №7 · сеть и инфраструктура</Link>
      )}
      <Link
        className="r1-next"
        to={(pages ? "/labs" : "/workshop") + "#final-proof"}
      >
        Финал и портфель
      </Link>
      {p.level === 7 ? (
        <Link className="r1-next" to={sceneUrl(story.epilogue[0])}>
          У гаража · Чек №017
        </Link>
      ) : (
        <p>
          Прощание у гаража откроется после семи глав и подтверждения всех трёх
          результатов.
        </p>
      )}
    </section>
  );
}

function ChapterCard({
  c,
  p,
  pages,
}: {
  c: Chapter;
  p: Progress;
  pages: boolean;
}) {
  const passed = c.number <= p.level;
  const required = labsFor(c);
  const tasks = story.final.filter((f) => f.chapter === c.number);
  const missing = required.filter((l) => !p.labs.has(l.id));
  return (
    <div className="r1-detail">
      <div className="r1-kicker">
        Год {c.year} · {c.scale}
      </div>
      <h2>{c.title}</h2>
      {c.number === 6 && <p>Год VI ушёл на переговоры и проверку сделки.</p>}
      <details>
        <summary>Как меняется NEXUS</summary>
        <p>{c.timeline}</p>
      </details>
      <div className="r1-scenes">
        {c.scenes.map((s) =>
          p.open(s) ? (
            <Link key={s.id} to={sceneUrl(s)}>
              {s.kind === "side" ? "Дополнительно · " : ""}
              {s.title}
            </Link>
          ) : null,
        )}
      </div>
      {!passed && (
        <p>
          {c.number > p.level + 1
            ? "Сначала заверши предыдущую главу. Все учебные материалы уже доступны."
            : "Итоговые сцены ждут подтверждений."}{" "}
          {c.number < 7 ? "Условное предложение" : "Условия внутреннего отбора"}{" "}
          · {c.rate} в месяц.
        </p>
      )}
      <ol className="r1-missions">
        {c.missions.map((m) => (
          <li key={m.topic}>
            <Link to={missionUrl(m.topic)}>
              <span>{num(m.number)}</span>
              <div>
                <b>{m.title}</b>
                <small>{m.lines[0].text}</small>
                <small>
                  {m.lesson} ·{" "}
                  {p.done.has(m.topic) ? "мини-экзамен сдан" : "открыть тему"}
                </small>
              </div>
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            {p.outcome(m.topic) && (
              <p className="r1-after">{p.outcome(m.topic)}</p>
            )}
          </li>
        ))}
      </ol>
      {required.length > 0 && (
        <section>
          <h3>Лаборатории · Docker на Windows или Mac</h3>
          <p>
            Для зачёта главы нужны квитанции. Посмотри <Link to="/workshop">подготовку к работе</Link>.
          </p>
          {required.map((l) => (
            <div key={l.id} className="r1-request">
              <Link to={labUrl(l.id)}>{l.title}</Link> ·{" "}
              {p.labs.has(l.id) ? "зачтено" : "нет зачёта"}
              <p>{l.brief}</p>
            </div>
          ))}
          {!!missing.length && (
            <small>Осталось проверок · {missing.length}</small>
          )}
        </section>
      )}
      {c.number === 4 && (
        <details>
          <summary>Материалы логистической смены</summary>
          {story.admin.map((a) => (
            <section key={a.title}>
              <h3>{a.title}</h3>
              <p>{a.text}</p>
              {a.links.map((l) => (
                <Link
                  className="r1-next"
                  key={l}
                  to={l === "backup" ? missionUrl(l) : "/lesson/" + l}
                >
                  {l}
                </Link>
              ))}
            </section>
          ))}
        </details>
      )}
      {tasks.length > 0 && (
        <details>
          <summary>Выпускные работы по сюжету</summary>
          {tasks.map((t) => (
            <section key={t.id}>
              <h3>{t.title}</h3>
              <p>{t.brief}</p>
              <Link to={"/lesson/" + t.lesson}>Материал</Link> ·{" "}
              <Link to={"/workshop?work=" + t.id + "#junior-final"}>
                Открыть работу
              </Link>
            </section>
          ))}
        </details>
      )}
      {c.number === 7 && <Ending p={p} pages={pages} />}
      {passed && c.number < 7 && (
        <Link className="r1-next" to={chapterUrl(story.chapters[c.number])}>
          Глава {num(c.number + 1)} →
        </Link>
      )}
    </div>
  );
}

function Reader({ s, c, p, pages }: { s: Scene; c: Chapter; p: Progress; pages:boolean }) {
  const navigation=useNavigationType();
  const sequence = [
    ...c.scenes.filter((x) => x.kind !== "side"),
    ...(c.number === 7 ? story.epilogue : []),
  ];
  const i = sequence.indexOf(s),
    next = sequence[i + 1];
  useEffect(() => {
    if(pages)write("nexus:reading",s.id);
    write(bookmarkKey, JSON.stringify({ version: 1, scene: s.id }));
    if(pages&&navigation==="PUSH")window.dispatchEvent(new CustomEvent("nexus:scene",{detail:s.id}));
    window.scrollTo(0, 0);
  }, [s.id,pages]);
  return (
    <section className="r1-reader" key={s.id}>
      {!pages && <Link to={chapterUrl(c)}>← Карта глав</Link>}
      <div className="r1-kicker">
        {s.kind === "end"
          ? "Эпилог"
          : s.kind === "side"
            ? "Дополнительная сцена"
            : "Глава " + num(c.number)}{" "}
        · {pages?<Link to={chapterUrl(c)}>{c.title}</Link>:c.title}
      </div>
      <h1>{s.title}</h1>
      <p>{s.place}</p>
      <Script lines={s.lines} />
      <nav aria-label="Дальше по сюжету">
        {pages && s.kind!=="side" && <Link to={i>0?sceneUrl(sequence[i-1]):s.kind==="start" && c.number===1?"/":chapterUrl(c)}>← Вернуться назад</Link>}
        {s.kind === "in" || (!pages && s.kind === "start") ? (
          <Link className="r1-next" to={missionUrl(c.missions[0].topic)}>
            {pages?"Далее":"К миссии · "+c.missions[0].title}
          </Link>
        ) : null}
        {i >= 0 && next && p.open(next) && s.kind !== "in" && (
          <Link className="r1-next" to={sceneUrl(next)}>
            {pages && s.kind==="start"?"Далее":next.title+" →"}
          </Link>
        )}
        {s.kind === "last" && c.number < 7 && (
          <Link
            className="r1-next"
            to={sceneUrl(story.chapters[c.number].scenes[0])}
          >
            К следующей главе
          </Link>
        )}
        {s === story.epilogue[1] && (
          <Link className="r1-next" to="/career">
            Карьерный маршрут · подготовить первый отклик
          </Link>
        )}
        {(!pages||s.kind==="side") && <Link to={chapterUrl(c)}>К заданиям главы</Link>}
      </nav>
    </section>
  );
}

export function Campaign({
  header,
  p,
  pages,
  entry,
}: {
  p: Progress;
  pages: boolean;
  header?: ReactNode;
  entry: ReactNode;
}) {
  const { search, hash } = useLocation(),
    q = new URLSearchParams(search);
  const scene = scenes.find((s) => s.id === q.get("scene") && p.open(s));
  const ch = scene
    ? (story.chapters.find((c) => c.scenes.includes(scene)) ??
      story.chapters[6])
    : (story.chapters.find((c) => String(c.number) === q.get("chapter")) ??
      p.current);
  const saved = readBookmark(read(bookmarkKey));
  useEffect(() => {
    if (["#map", "#journal", "#chapter"].includes(hash))
      document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [search, hash]);
  return (
    <div className="sunset r1">
      {header ?? <header className="port-nav">
        <Link className="port-logo" to="/" aria-label="NEXUS · главная">
          NEXUS
        </Link>
        <nav aria-label="Разделы Academy">
          <Link to="/workshop">Маршрут</Link>
          <Link to="/labs">Практика</Link>
          <Link to={pages ? route + "#journal" : "/overview"}>Прогресс</Link>
        </nav>
        <Link
          className="port-switch"
          to="/"
          onClick={() => setMode(false)}
          aria-label="Сюжет / Обычный · перейти в обычный режим"
        >
          <b>Сюжет</b> / Обычный
        </Link>
      </header>}
      <main id="main">
        {scene ? (
          <Reader pages={pages} c={ch} s={scene} p={p} />
        ) : (
          <>
            <section className="port-hero">
              <div className="r1-art">
                <img
                  src={sunset}
                  alt="Рауль, Джейсон и Лусия в Ветроливе"
                  width="1672"
                  height="941"
                />
              </div>
              <div className="port-copy">
                <h1>
                  NEXUS: <span>FROM ZERO</span>
                </h1>
                <p>Первая смена у порта</p>
                <div className="port-actions">
                  {entry}
                  {!pages && <Link to="/" onClick={() => setMode(false)}>Без сюжета</Link>}
                </div>
              </div>
            </section>
            <section className="port-itinerary">
              <h2>Твоя первая смена</h2>
              <ol className="port-cards">
                {[
                  ["fact", "Запрос и ответ"],
                  ["process", "Процессы и порты"],
                  ["read-log", "Чтение логов"],
                ].map(([id, title], i) => (
                  <li key={id}>
                    <Link
                      className={"port-card port-" + id}
                      to={missionUrl(id)}
                    >
                      <span>{num(i + 1)}</span>
                      {title}
                    </Link>
                  </li>
                ))}
              </ol>
              <p className="r1-guide">
                Ты играешь за Джейсона. Начни с{" "}
                <Link to={sceneUrl(scenes[0])}>
                  собеседования в автосервисе
                </Link>
                . Карточки выше — быстрые ссылки.{" "}
                <Link to="/workshop">Все темы по порядку</Link>
              </p>
              <h2 id="map">Карта глав</h2>
              <nav className="r1-map" aria-label="Главы">
                {story.chapters.map((c, i) => {
                  const Icon = icons[i];
                  return (
                    <Link
                      key={c.number}
                      className={"r1-cover cover-" + i}
                      to={route + "?chapter=" + c.number + "#chapter"}
                      aria-current={ch === c ? "page" : undefined}
                    >
                      <div>
                        <span>{num(c.number)}</span>
                        <Icon size={28} aria-hidden="true" />
                      </div>
                      {c.title}
                      <small>
                        {c.missions.filter((m) => p.done.has(m.topic)).length} /{" "}
                        {c.missions.length} тем ·{" "}
                        {c.number <= p.level ? "зачтено" : "год " + c.year}
                      </small>
                    </Link>
                  );
                })}
              </nav>
              <div className="r1-grid" id="chapter">
                <ChapterCard key={ch.number} c={ch} p={p} pages={pages} />
                <aside>
                  {saved && p.open(saved) && (
                    <Link className="r1-next" to={sceneUrl(saved)}>
                      Вернуться к сцене · {saved.title}
                    </Link>
                  )}
                  <Journal p={p} />
                  <p>
                    По сюжету ты Джейсон. Пройти уроки можно в любом режиме.
                    Реплики и дополнительные сцены не заменяют практику.
                  </p>
                  <Link to="/academy">Каталог уроков</Link> ·{" "}
                  <Link to="/career">Карьера</Link>
                </aside>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export function Context({
  topic,
  task,
  phase,
  progress,
  plain = false,
}: {
  topic?: string;
  task?: string | null;
  phase?: number;
  progress?: Progress;
  plain?: boolean;
}) {
  const [active, show] = useState(() => storyEnabled(plain));
  const m = missions.find((x) => x.topic === topic),
    lab = story.labs.find((x) => x.id === task);
  const ch = story.chapters.find((c) =>
    c.missions.some((item) => item.topic === (m?.topic ?? lab?.topic)),
  );
  if (!ch) return null;
  const date = lab && progress?.labs.get(lab.id);
  function change(value: boolean) {
    setMode(value);
    show(value);
  }
  return (
    <section className="port-context panel">
      <div className="port-tools">
        <Link to={active ? chapterUrl(ch) : "/workshop"}>
          {active ? "К обзору смены" : "К маршруту"}
        </Link>
        <div role="group" aria-label="Режим смены" className="port-toggle">
          <button
            type="button"
            aria-pressed={active}
            onClick={() => change(true)}
          >
            Сюжетный
          </button>
          <button
            type="button"
            aria-pressed={!active}
            onClick={() => change(false)}
          >
            Обычный
          </button>
        </div>
      </div>
      {active && m && phase !== 3 && (
        <>
          <h2>
            {num(m.number)} · {m.title}
          </h2>
          {phase === 0 && (
            <>
              <Script lines={m.lines} />
              <Link to={"/lesson/" + m.lesson}>
                Связанный урок · {m.lesson}
              </Link>
            </>
          )}
          {phase === 4 && (
            <p className="r1-after">
              {progress?.outcome(m.topic) ||
                "Мини-экзамен сдан. Сверь отдельные подтверждения в журнале."}
            </p>
          )}
        </>
      )}
      {active && lab && (
        <>
          <h2>{lab.title}</h2>
          {lab.id === "backup-recovery" ? (
            <Script lines={story.backup} />
          ) : (
            <p>{lab.brief}</p>
          )}
          <div className="port-log" role="status">
            Журнал смены ·{" "}
            {!progress ? (
              "Проверяем историю…"
            ) : date ? (
              <time dateTime={date}>
                Зачтено · {new Date(date).toLocaleString("ru-RU")}
              </time>
            ) : (
              "Пока нет зачёта"
            )}
          </div>
        </>
      )}
    </section>
  );
}
