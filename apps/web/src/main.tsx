import React, { useState, useEffect, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Link,
  useParams,
} from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Terminal,
  LayoutDashboard,
  Map,
  BookOpen,
  FlaskConical,
  Network,
  RotateCcw,
  CalendarDays,
  BriefcaseBusiness,
  Settings,
  ChevronRight,
  ChevronLeft,
  Check,
  Clock,
  Search,
  Menu,
  X,
  Sun,
  Moon,
  WifiOff,
  ShieldCheck,
  Lightbulb,
  Copy,
  Download,
  Upload,
  ExternalLink,
  Target,
  CheckCircle2,
  Layers,
  Command,
  Play,
  Activity,
  Bookmark,
} from "lucide-react";
const Markdown = lazy(() => import("./Markdown"));
import { MissionBrief, PersonalizedExplanation } from "./MissionBrief";
import PersonalizationSettings from "./PersonalizationSettings";
import missionData from "../../../content/personalization/missions.json";
import {
  selectVariant,
  checkMissionAnswer,
  type Mission,
} from "../../../packages/content-engine/personalization";
import {
  parsePersonalization,
  humorLine,
} from "../../../packages/domain/src/personalization";
import rawLessons from "../../../content/lessons/index.json";
import {
  deriveProgress,
  requiredXP,
  scheduleReview,
  createReview,
  dayPlan,
  type LearningEvent,
  type ReviewQuality,
  type StudySchedule,
} from "../../../packages/domain/src";
import { db, defaultSchedule, exportData, importData } from "./storage";
import "./styles.css";
const lessons = rawLessons.filter((l) => l.publicationStatus === "published");
type Lesson = (typeof lessons)[number];
const queryClient = new QueryClient();
function useEvents() {
  return useQuery({
    queryKey: ["events"],
    queryFn: () => db.events.toArray(),
    initialData: [] as LearningEvent[],
  });
}
function useProgress() {
  const { data } = useEvents();
  return deriveProgress(data);
}
function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: async () =>
      Object.fromEntries(
        (await db.settings.toArray()).map((s) => [s.id, s.value]),
      ),
    initialData: {} as Record<string, unknown>,
  });
}
const nav = [
  { to: "/", label: "Обзор", icon: LayoutDashboard },
  { to: "/campaign", label: "Карьерная кампания", icon: Map },
  { to: "/academy", label: "Академия", icon: BookOpen },
  { to: "/labs", label: "Лаборатории", icon: FlaskConical },
  { to: "/skills", label: "Компетенции", icon: Network },
  { to: "/review", label: "Повторение", icon: RotateCcw },
  { to: "/planner", label: "Учебный план", icon: CalendarDays },
  { to: "/career", label: "Карьерный центр", icon: BriefcaseBusiness },
];
export function App() {
  const [menu, setMenu] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const { data: settings } = useSettings();
  const progress = useProgress();
  const eventsQuery = useEvents();
  const settingsQuery = useSettings();
  const [theme, setTheme] = useState(
    localStorage.getItem("academy-theme") || "dark",
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("academy-theme", theme);
  }, [theme]);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, []);
  return (
    <>
      <a className="skip" href="#main">
        К содержанию
      </a>
      <aside className={`sidebar ${menu ? "open" : ""}`}>
        <Link to="/" className="brand" onClick={() => setMenu(false)}>
          <span className="brand-icon">
            <Terminal size={22} />
          </span>
          <span>
            DevOps<span className="brand-sub">ACADEMY</span>
          </span>
        </Link>
        <div className="workspace">
          <span className="workspace-avatar">N</span>
          <span>
            NEXUS Infrastructure<small>Учебное пространство</small>
          </span>
        </div>
        <span className="nav-caption">ВАШЕ ОБУЧЕНИЕ</span>
        <nav>
          {nav.map((n) => (
            <NavLink
              end={n.to === "/"}
              to={n.to}
              key={n.to}
              onClick={() => setMenu(false)}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              <n.icon size={19} />
              {n.label}
              {n.to === "/review" && (
                <span className="nav-count">
                  {progress.theoryLessonIds.length}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="rank-mini">
            <span className="rank-icon">
              <ShieldCheck size={21} />
            </span>
            <div>
              Новичок
              <small>
                Уровень {progress.level} · {progress.xp} XP
              </small>
            </div>
          </div>
          <div className="xp-track">
            <i
              style={{
                width: `${Math.min(100, (progress.xp / requiredXP(progress.level + 1)) * 100)}%`,
              }}
            />
          </div>
          <small className="muted">Учебный ранг</small>
          <NavLink to="/settings" onClick={() => setMenu(false)}>
            <Settings size={18} />
            Настройки
          </NavLink>
        </div>
      </aside>
      {menu && (
        <button
          className="backdrop"
          aria-label="Закрыть меню"
          onClick={() => setMenu(false)}
        />
      )}
      <div className="app">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-toggle"
              aria-label="Открыть меню"
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
            <span>Личное пространство</span>
            <ChevronRight size={14} />
            <strong>Академия</strong>
          </div>
          <div className="top-actions">
            <span className="local-status">
              <span className="status-dot" />
              {online ? "Локальный режим" : "Без сети"}
            </span>
            <button
              className="icon-button"
              aria-label={
                theme === "dark"
                  ? "Включить светлую тему"
                  : "Включить тёмную тему"
              }
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <Link to="/settings" className="avatar" aria-label="Профиль">
              {String(settings.name || "У")
                .slice(0, 1)
                .toUpperCase()}
            </Link>
          </div>
        </header>
        {!online && (
          <div className="offline-banner">
            <WifiOff size={16} />
            Вы без сети. Результаты сохраняются на этом устройстве.
          </div>
        )}
        <main id="main">
          {(eventsQuery.isError || settingsQuery.isError) && (
            <p className="error-box" role="alert">
              Локальное хранилище недоступно. Прогресс не загружен. Проверьте
              настройки браузера и доступ к IndexedDB.
            </p>
          )}
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/academy" element={<Academy />} />
            <Route path="/lesson/:id" element={<LessonPage />} />
            <Route path="/campaign" element={<Campaign />} />
            <Route path="/skills" element={<Skills />} />
            <Route path="/review" element={<Review />} />
            <Route path="/planner" element={<Planner />} />
            <Route path="/labs" element={<Labs />} />
            <Route path="/career" element={<Career />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route
              path="*"
              element={
                <>
                  <h1>Страница не найдена</h1>
                  <Link to="/">Вернуться в академию</Link>
                </>
              }
            />
          </Routes>
        </main>
        <footer>
          DEVOPS ACADEMY{" "}
          <span>Самостоятельный навык важнее отметки «выполнено».</span>
          <span>Учебная среда · v0.1</span>
        </footer>
      </div>
    </>
  );
}
function Dashboard() {
  const p = useProgress();
  const { data: settings } = useSettings();
  const next =
    lessons.find((l) => !p.theoryLessonIds.includes(l.id)) || lessons[0];
  const schedule = (settings.schedule as StudySchedule) || defaultSchedule;
  const today = dayPlan(new Date().toISOString(), schedule);
  const profile = parsePersonalization(settings.personalization);
  return (
    <>
      <div className="page-intro">
        <div>
          <div className="eyebrow">ВАШ ПУТЬ В ИНЖЕНЕРИЮ</div>
          <h1>
            {settings.name
              ? `С возвращением, ${String(settings.name)}`
              : "Большой путь начинается с основ"}
            <span className="heading-dot">.</span>
          </h1>
          <p>
            {profile.storyDensity === "none"
              ? "Разбирайтесь в технологиях. Практикуйтесь. Становитесь самостоятельнее."
              : humorLine(profile, "intro")}
          </p>
        </div>
        <div className="date-label">
          <CalendarDays size={16} />
          {new Intl.DateTimeFormat("ru", {
            day: "numeric",
            month: "long",
            timeZone: schedule.timezone,
          }).format(new Date())}
        </div>
      </div>
      <div className="dashboard-grid">
        <section className="hero">
          <div className="hero-copy">
            <div className="pill">
              <span />
              NEXUS · НАЧАЛО КАМПАНИИ
            </div>
            <h2>
              Ваш первый день
              <br />в IT-команде
            </h2>
            <p>
              За каждой работающей системой стоит инженер.
              <br className="desktop-only" /> Начните с того, как устроен
              цифровой мир.
            </p>
            <Link className="button primary" to={`/lesson/${next.id}`}>
              <Play size={16} fill="currentColor" />
              {p.attempts ? "Продолжить обучение" : "Начать обучение"}
            </Link>
            <span className="hero-meta">
              <Clock size={14} />
              {next.estimatedMinutes} минут<span>•</span>Без предварительных
              знаний
            </span>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="orbital orbital-one" />
            <div className="orbital orbital-two" />
            <div className="art-grid" />
            <div className="terminal-object">
              <div className="terminal-dots">
                <i />
                <i />
                <i />
              </div>
              <div className="terminal-body">
                <Terminal size={65} strokeWidth={1.5} />
                <span>
                  hello, engineer<span className="cursor">_</span>
                </span>
                <div className="code-line" />
                <div className="code-line short" />
              </div>
            </div>
            <span className="floating-tag tag-linux">
              <Command size={17} /> Основы IT
            </span>
            <span className="floating-tag tag-secure">
              <ShieldCheck size={17} /> Сначала понимание
            </span>
          </div>
        </section>
        <section className="rank-card panel">
          <div className="card-eyebrow">
            ВАШ УЧЕБНЫЙ РАНГ <ShieldCheck size={17} />
          </div>
          <div className="rank-large">
            <ShieldCheck size={40} strokeWidth={1.4} />
          </div>
          <h3>Новичок</h3>
          <p>
            Каждый инженер когда-то
            <br />
            начинал с нуля.
          </p>
          <div className="rank-progress">
            <strong>Уровень {p.level}</strong>
            <span>
              {p.xp} / {requiredXP(p.level + 1)} XP
            </span>
          </div>
          <div className="xp-track">
            <i
              style={{ width: `${(p.xp / requiredXP(p.level + 1)) * 100}%` }}
            />
          </div>
          <small>
            Ранг отражает учебные достижения,
            <br />а не профессиональную квалификацию.
          </small>
        </section>
      </div>
      <div className="stats-row">
        <Stat
          icon={BookOpen}
          value={`${p.theoryLessonIds.length} / ${lessons.length}`}
          label="Теоретических проверок"
        />
        <Stat icon={Target} value="0" label="Подтверждённых навыков" />
        <Stat
          icon={Activity}
          value={String(p.attempts)}
          label="Учебных попыток"
        />
        <Stat
          icon={Clock}
          value={`${today.minutes} мин`}
          label={`План · ${today.isWorkDay ? "рабочий" : "свободный"} день`}
        />
      </div>
      <div className="lower-grid">
        <section>
          <div className="section-title">
            <h2>Следующие шаги</h2>
            <Link to="/academy">
              Все материалы <ChevronRight size={15} />
            </Link>
          </div>
          <div className="lesson-list">
            {lessons.map((l, i) => (
              <LessonRow
                key={l.id}
                lesson={l}
                index={i}
                done={p.theoryLessonIds.includes(l.id)}
                recommended={l.id === next.id}
              />
            ))}
          </div>
          <div className="insight">
            <span className="insight-icon">
              <Lightbulb size={19} />
            </span>
            <div>
              <strong>Понимать, а не просто запоминать</strong>
              <p>
                После урока объясните тему своими словами. Это первый шаг к
                самостоятельной работе.
              </p>
            </div>
          </div>
        </section>
        <section>
          <div className="section-title">
            <h2>План на сегодня</h2>
            <Link to="/planner">
              <CalendarDays size={18} />
            </Link>
          </div>
          <div className="panel today-panel">
            <span className="label">СПОКОЙНЫЙ СТАРТ</span>
            <h3>Основа для следующего шага</h3>
            <div className="plan-item">
              <span className="plan-icon">
                <BookOpen size={18} />
              </span>
              <div>
                <strong>{next.title}</strong>
                <small>Теория и проверка · {next.estimatedMinutes} мин</small>
              </div>
              <Link
                to={`/lesson/${next.id}`}
                aria-label="Открыть рекомендованный урок"
              >
                <ChevronRight size={19} />
              </Link>
            </div>
            <div className="plan-item">
              <span className="plan-icon">
                <RotateCcw size={18} />
              </span>
              <div>
                <strong>Закрепите изученное</strong>
                <small>
                  {p.theoryLessonIds.length
                    ? "Карточки уже доступны"
                    : "Появится после первого урока"}
                </small>
              </div>
              <Link to="/review" aria-label="Открыть повторение">
                <ChevronRight size={19} />
              </Link>
            </div>
            <p className="plan-note">
              <ShieldCheck size={15} />
              Без гонки за серией дней. В вашем темпе.
            </p>
          </div>
          <Link to="/career" className="career-promo">
            <span className="career-promo-icon">
              <BriefcaseBusiness size={21} />
            </span>
            <div>
              <span className="label">КАРЬЕРНАЯ ЦЕЛЬ</span>
              <strong>Первая работа в IT</strong>
              <small>Начните с фундамента</small>
            </div>
            <ChevronRight size={18} />
          </Link>
        </section>
      </div>
    </>
  );
}
function Stat({
  icon: Icon,
  value,
  label,
}: {
  icon: typeof Clock;
  value: string;
  label: string;
}) {
  return (
    <div className="stat">
      <span>
        <Icon size={20} />
      </span>
      <div>
        <strong>{value}</strong>
        <small>{label}</small>
      </div>
    </div>
  );
}
function LessonRow({
  lesson,
  index,
  done,
  recommended = false,
}: {
  lesson: Lesson;
  index: number;
  done: boolean;
  recommended?: boolean;
}) {
  return (
    <Link
      className={`lesson-row ${recommended ? "recommended" : ""}`}
      to={`/lesson/${lesson.id}`}
    >
      <span className={`lesson-number ${done ? "done" : ""}`}>
        {done ? <Check size={20} /> : String(index + 1).padStart(2, "0")}
      </span>
      <div>
        <div className="lesson-row-title">
          {lesson.title}
          {recommended && <span className="next-badge">СЛЕДУЮЩИЙ ШАГ</span>}
        </div>
        <small>{lesson.description}</small>
        <div className="lesson-meta">
          <Clock size={13} />
          {lesson.estimatedMinutes} мин<span>Основы IT</span>
          {done && <span className="success-text">Теория проверена</span>}
        </div>
      </div>
      <ChevronRight size={20} />
    </Link>
  );
}
function Academy() {
  const [search, setSearch] = useState("");
  const p = useProgress();
  return (
    <>
      <PageHeading
        eyebrow="БИБЛИОТЕКА ОБУЧЕНИЯ"
        title="Академия"
        text="Сначала понимание, затем практика. Все материалы доступны в вашем темпе."
      />
      <div className="catalog-toolbar">
        <label className="search">
          <Search size={19} />
          <input
            aria-label="Поиск по урокам"
            placeholder="Найти тему или понятие…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <span className="muted">{lessons.length} опубликованных урока</span>
      </div>
      <div className="section-title">
        <h2>Начало пути · Основы IT</h2>
        <span className="label">ГЛАВА 01</span>
      </div>
      <div className="lesson-list">
        {lessons
          .filter((l) =>
            (l.title + " " + l.description)
              .toLowerCase()
              .includes(search.toLowerCase()),
          )
          .map((l) => (
            <LessonRow
              key={l.id}
              lesson={l}
              index={lessons.indexOf(l)}
              done={p.theoryLessonIds.includes(l.id)}
            />
          ))}
      </div>
      {!lessons.some((l) =>
        (l.title + " " + l.description)
          .toLowerCase()
          .includes(search.toLowerCase()),
      ) && (
        <Empty
          icon={Search}
          title="Ничего не найдено"
          text="Попробуйте другое слово: компьютер, IT или профессии."
        />
      )}
      <p className="muted small-note">
        Следующие главы публикуются после проверки материалов и практических
        заданий.
      </p>
    </>
  );
}
function PageHeading({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text: string;
}) {
  return (
    <div className="page-intro">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>
          {title}
          <span className="heading-dot">.</span>
        </h1>
        <p>{text}</p>
      </div>
    </div>
  );
}
function Empty({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof Clock;
  title: string;
  text: string;
}) {
  return (
    <div className="empty panel">
      <Icon size={32} />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}
function LessonPage() {
  const { id } = useParams();
  const lesson = lessons.find((l) => l.id === id);
  return lesson ? (
    <LessonContent key={id} lesson={lesson} />
  ) : (
    <Empty
      icon={BookOpen}
      title="Урок не опубликован"
      text="Выберите доступный материал в Академии."
    />
  );
}
function LessonContent({ lesson }: { lesson: Lesson }) {
  const qc = useQueryClient();
  const [tab, setTab] = useState("theory");
  const [selected, setSelected] = useState<string[]>([]);
  const [hint, setHint] = useState(0);
  const [hintLoaded, setHintLoaded] = useState(false);
  const [usedAI, setUsedAI] = useState(false);
  const [result, setResult] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [bookmarked, setBookmarked] = useState(false);
  const task = lesson.practiceTasks[0];
  const { data: settings } = useSettings();
  const profile = parsePersonalization(settings.personalization);
  const mission = missionData.find((m) => m.taskId === task.id) as Mission;
  const [variantOffset, setVariantOffset] = useState(0);
  const baseVariant = selectVariant(mission, profile, lessons.indexOf(lesson));
  const variant =
    mission.variants[
      (mission.variants.findIndex((v) => v.id === baseVariant.id) +
        variantOffset) %
        mission.variants.length
    ]!;
  useEffect(() => {
    setSelected([]);
    setResult(null);
    setPrompt("");
  }, [variant.id]);

  const p = useProgress();
  useEffect(() => {
    db.settings
      .get(`hint:${task.id}:${lesson.version}`)
      .then((s) => {
        if (typeof s?.value === "number") setHint(s.value);
        setHintLoaded(true);
      })
      .catch(() => setError("Не удалось прочитать историю подсказок"));
    db.settings
      .get(`note:${lesson.id}`)
      .then((s) => setNote(String(s?.value || "")))
      .catch(() => setError("Не удалось прочитать заметку"));
    db.settings
      .get(`bookmark:${lesson.id}`)
      .then((s) => setBookmarked(Boolean(s?.value)))
      .catch(() => {});
    db.settings.put({ id: "lastLesson", value: lesson.id }).catch(() => {});
    db.settings
      .get(`position:${lesson.id}`)
      .then((s) => {
        if (typeof s?.value === "number") window.scrollTo(0, s.value);
      })
      .catch(() => {});
    let timer: ReturnType<typeof setTimeout>;
    const save = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        db.settings
          .put({ id: `position:${lesson.id}`, value: window.scrollY })
          .catch(() => {});
      }, 500);
    };
    window.addEventListener("scroll", save);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", save);
    };
  }, [lesson.id]);
  async function submit() {
    if (!selected.length || saving) return;
    setSaving(true);
    setError("");
    const correct = checkMissionAnswer(lesson, mission, variant.id, selected);
    const event: LearningEvent = {
      id: crypto.randomUUID(),
      type: "quiz-submitted",
      lessonId: lesson.id,
      assessmentId: task.id,
      variantId: variant.id,
      lessonVersion: lesson.version,
      selectedOptionIds: [...selected],
      occurredAt: new Date().toISOString(),
      correct,
      hintLevel: hint as LearningEvent["hintLevel"],
      usedAI,
    };
    try {
      await db.transaction("rw", db.events, db.reviews, async () => {
        await db.events.add(event);
        if (correct) {
          for (const card of lesson.reviewCards) {
            if (!(await db.reviews.get(card.id)))
              await db.reviews.put({
                id: card.id,
                lessonId: lesson.id,
                state: createReview(new Date().toISOString()),
              });
          }
        }
      });
      await qc.invalidateQueries({ queryKey: ["events"] });
      setResult(correct);
    } catch {
      setError(
        "Не удалось сохранить попытку. Проверьте доступ к хранилищу браузера.",
      );
    } finally {
      setSaving(false);
    }
  }
  async function saveNote() {
    try {
      await db.settings.put({ id: `note:${lesson.id}`, value: note });
      setSaved(true);
    } catch {
      setError("Заметка не сохранена");
    }
  }
  function makePrompt() {
    setPrompt(
      `Ты наставник DevOps Academy. Я абсолютный новичок. Тема: ${lesson.title}. Теория проверена по ${p.theoryLessonIds.length} темам, практические компетенции ещё не подтверждены. Задание (${variant.organization}, вариант ${variant.id}): ${variant.prompt}. Моя попытка: ${selected.map((s) => task.options.find((o) => o.id === s)?.text).join("; ") || "Ещё не сформулирована"}. Ошибка: ${result === false ? "Ответ не прошёл проверку" : "Не указана"}. Максимальная подсказка: ${hint}. Помоги разобраться вопросами, не выдавай готовое решение. Объясни новые термины. После разбора предложи альтернативную задачу того же уровня. Тон: ${profile.humor}; ненормативная лексика: ${profile.allowProfanity ? "разрешена" : "запрещена"}. Никаких сюжетных спойлеров GTA VI, унижения ученика или невыученных команд.`,
    );
  }
  return (
    <>
      <Link className="back-link" to="/academy">
        <ChevronLeft size={16} />К материалам
      </Link>
      <div className="lesson-heading">
        <span className="eyebrow">
          ОСНОВЫ IT · УРОК {lessons.indexOf(lesson) + 1}
        </span>
        <h1>{lesson.title}</h1>
        <p>{lesson.description}</p>
        <div className="lesson-meta">
          <Clock size={15} />
          {lesson.estimatedMinutes} мин<span>Для начинающих</span>
          <span>Версия {lesson.version}</span>
          <button
            className={`text-button ${bookmarked ? "success-text" : ""}`}
            onClick={async () => {
              try {
                await db.settings.put({
                  id: `bookmark:${lesson.id}`,
                  value: !bookmarked,
                });
                setBookmarked(!bookmarked);
              } catch {
                setError("Закладка не сохранена");
              }
            }}
          >
            <Bookmark size={15} />
            {bookmarked ? "В закладках" : "В закладки"}
          </button>
        </div>
      </div>
      <div className="tabs" role="tablist" aria-label="Разделы урока">
        {[
          ["theory", "Материал"],
          ["practice", "Проверка понимания"],
          ["notes", "Заметки и наставник"],
        ].map(([key, label]) => (
          <button
            role="tab"
            aria-selected={tab === key}
            key={key}
            className={tab === key ? "active" : ""}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="error-box">
          {error}
        </p>
      )}
      <div className="lesson-layout">
        <article className="reading panel">
          {tab === "theory" ? (
            <>
              <MissionBrief
                mission={mission}
                variant={variant}
                profile={profile}
                compact
              />
              <PersonalizedExplanation
                lessonId={lesson.id}
                style={profile.explanationStyle}
              />
              <div className="objective">
                <Target size={23} />
                <div>
                  <strong>После урока вы сможете</strong>
                  <ul>
                    {lesson.learningObjectives.map((o) => (
                      <li key={o}>{o}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <section>
                <h2>Перед началом</h2>
                <p>
                  {lesson.prerequisites.length
                    ? "Рекомендуем сначала изучить:"
                    : "Предварительные знания не требуются."}
                </p>
                {lesson.prerequisites.map((id) => (
                  <p key={id}>
                    <Link to={`/lesson/${id}`}>
                      {lessons.find((l) => l.id === id)?.title || id}
                    </Link>
                  </p>
                ))}
                <h3>Новые понятия простыми словами</h3>
                <dl className="term-list">
                  {lesson.introducedTerms.map((t) => (
                    <div key={t.term}>
                      <dt>{t.term}</dt>
                      <dd>{t.definition}</dd>
                    </div>
                  ))}
                </dl>
              </section>
              {lesson.contentBlocks.map((block) => (
                <section key={block.id} id={block.id}>
                  <h2>{block.title}</h2>
                  <Suspense fallback={<p>Загружаем материал…</p>}>
                    <Markdown>{block.body}</Markdown>
                  </Suspense>
                </section>
              ))}
              <section>
                <h2>Проверьте, можете ли объяснить</h2>
                <p>
                  Ответьте вслух, затем запишите свой разбор в заметках. Эти
                  открытые ответы не оцениваются автоматически.
                </p>
                <ul>
                  {lesson.interviewQuestions.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
                <h3>Официальные источники</h3>
                <ul>
                  {lesson.references.map((r) => (
                    <li key={r.url}>
                      <a href={r.url} target="_blank" rel="noreferrer">
                        {r.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
              <button
                className="button primary"
                onClick={() => {
                  setTab("practice");
                  window.scrollTo(0, 0);
                }}
              >
                Перейти к проверке
              </button>
            </>
          ) : tab === "practice" ? (
            <>
              <MissionBrief
                mission={mission}
                variant={variant}
                profile={profile}
              />
              <button
                className="text-button"
                disabled={saving}
                onClick={() => setVariantOffset((i) => i + 1)}
              >
                Другой рабочий контекст
              </button>
              <p className="muted">
                Контекст меняется. Проверка, сложность и учёт подсказок общие;
                повторной награды за тему нет.
              </p>
              <span className="label">АКТИВНАЯ ПРОВЕРКА</span>
              <h2>{variant.prompt}</h2>
              <p className="muted">
                {task.correctOptionIds.length > 1
                  ? "Выберите все верные варианты."
                  : "Выберите один верный вариант."}{" "}
                Попытка сохранится локально.
              </p>
              <fieldset className="options">
                <legend className="sr-only">Варианты ответа</legend>
                {task.options.map((option) => (
                  <label
                    key={option.id}
                    className={selected.includes(option.id) ? "selected" : ""}
                  >
                    <input
                      type={
                        task.correctOptionIds.length > 1 ? "checkbox" : "radio"
                      }
                      name={task.id}
                      checked={selected.includes(option.id)}
                      onChange={() => {
                        setResult(null);
                        setSelected(
                          task.correctOptionIds.length > 1
                            ? selected.includes(option.id)
                              ? selected.filter((s) => s !== option.id)
                              : [...selected, option.id]
                            : [option.id],
                        );
                      }}
                    />
                    {option.text}
                  </label>
                ))}
              </fieldset>
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={usedAI}
                  onChange={(e) => setUsedAI(e.target.checked)}
                />
                Я использовал(а) помощь ИИ
              </label>
              <button
                className="button primary"
                disabled={!selected.length || saving || !hintLoaded}
                onClick={submit}
              >
                {saving ? "Сохраняем…" : "Проверить ответ"}
              </button>
              {result !== null && (
                <div
                  role="status"
                  className={result ? "feedback success" : "feedback failure"}
                >
                  <strong>
                    {result
                      ? "Понимание темы проверено"
                      : "Пока не получилось — разберёмся"}
                  </strong>
                  <p className="mentor-quip">
                    {humorLine(profile, result ? "success" : "retry")}
                  </p>
                  <p>
                    {result || hint === 4
                      ? task.explanation
                      : "Сравните варианты с моделью из урока. Можно запросить последовательные подсказки и попробовать снова."}
                  </p>
                  {result && (
                    <p>
                      {hint || usedAI
                        ? "Попытка отмечена как выполненная с помощью."
                        : "Вы прошли теоретическую проверку самостоятельно."}{" "}
                      {p.theoryLessonIds.includes(lesson.id)
                        ? "Награда за тему: 10 XP, повторно не начисляется."
                        : "Первый успех в теме приносит 10 XP."}{" "}
                      Практический навык этим не подтверждается.
                    </p>
                  )}
                  <p>
                    <strong>Перенесите знание в новую ситуацию:</strong>{" "}
                    {task.alternativeTask}
                  </p>
                  {result && (
                    <Link className="button secondary" to="/review">
                      Перейти к повторению
                    </Link>
                  )}
                </div>
              )}
              <div className="hint-area">
                <h3>
                  <Lightbulb size={18} />
                  Подсказки · {hint} / 4
                </h3>
                {task.hints.slice(0, hint).map((h, i) => (
                  <p key={h}>
                    <strong>{i + 1}.</strong> {h}
                  </p>
                ))}
                <button
                  className="text-button"
                  disabled={hint >= 4 || !hintLoaded}
                  onClick={async () => {
                    try {
                      await db.settings.put({
                        id: `hint:${task.id}:${lesson.version}`,
                        value: hint + 1,
                      });
                      setHint(hint + 1);
                    } catch {
                      setError("Не удалось сохранить использование подсказки");
                    }
                  }}
                >
                  {hint === 3
                    ? "Показать разбор решения"
                    : hint >= 4
                      ? "Все подсказки открыты"
                      : "Получить следующую подсказку"}
                </button>
                <small className="muted">
                  Максимальный уровень помощи сохраняется в попытке. После
                  разбора нужна новая самостоятельная задача.
                </small>
              </div>
            </>
          ) : (
            <>
              <h2>Ваши инженерные заметки</h2>
              <p>
                Объясните тему своими словами. Открытые ответы пока требуют
                самостоятельной или ручной проверки.
              </p>
              <textarea
                aria-label="Заметка к уроку"
                value={note}
                onChange={(e) => {
                  setNote(e.target.value);
                  setSaved(false);
                }}
                placeholder="Что я понял(а)? Где это применяется? Какие вопросы остались?"
                rows={8}
              />
              <button className="button secondary" onClick={saveNote}>
                {saved ? "Заметка сохранена" : "Сохранить заметку"}
              </button>
              <hr />
              <h2>Разобраться с наставником</h2>
              <p>
                Сформируйте запрос, проверьте его и вручную перенесите в
                ChatGPT. Здесь нет автоматического подключения к ИИ.
              </p>
              <button className="button secondary" onClick={makePrompt}>
                Сформировать запрос
              </button>
              {prompt && (
                <>
                  <textarea
                    aria-label="Запрос для ChatGPT"
                    rows={10}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                  />
                  <div className="button-row">
                    <button
                      className="button secondary"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(prompt);
                          setSaved(true);
                        } catch {
                          setError(
                            "Копирование недоступно. Выделите текст вручную.",
                          );
                        }
                      }}
                    >
                      <Copy size={16} />
                      Скопировать
                    </button>
                    <a
                      className="button secondary"
                      href="https://chatgpt.com"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Открыть ChatGPT <ExternalLink size={15} />
                    </a>
                  </div>
                  <small className="muted">
                    Перед передачей удалите личные данные и секреты. Ответ ИИ не
                    подтверждает компетенцию.
                  </small>
                </>
              )}
            </>
          )}
        </article>
        <aside className="lesson-aside">
          <div className="panel">
            <span className="label">В ЭТОМ УРОКЕ</span>
            {lesson.contentBlocks.map((block, i) => (
              <a
                href={`#${block.id}`}
                key={block.id}
                onClick={() => setTab("theory")}
              >
                <span>{String(i + 1).padStart(2, "0")}</span>
                {block.title}
              </a>
            ))}
          </div>
          <div className="aside-tip">
            <ShieldCheck size={24} />
            <strong>Сначала объясните себе</strong>
            <p>Умение пересказать решение важнее правильного клика.</p>
          </div>
        </aside>
      </div>
    </>
  );
}
function Campaign() {
  const p = useProgress();
  const stages = [
    [
      "Первый рабочий день",
      "Разобраться в IT и устройстве компьютера",
      "3 урока доступны",
    ],
    [
      "Наследство Геннадия",
      "Linux: файлы, процессы, пользователи и диагностика",
      "В разработке",
    ],
    [
      "Интернет опять сломался",
      "Сети: от IP-адреса до поиска причины неисправности",
      "Запланировано",
    ],
    [
      "Администратор без права на панику",
      "Системное администрирование: Linux, Windows, AD и поддержка пользователей",
      "Запланировано",
    ],
    ["Хватит делать это вручную", "Git, Bash, Python и API", "Запланировано"],
    [
      "На моём компьютере работает",
      "Docker: контейнеры и воспроизводимые окружения",
      "Запланировано",
    ],
    [
      "Деплой в пятницу",
      "CI/CD, Ansible, deployment и rollback",
      "Запланировано",
    ],
    [
      "Production горит",
      "DevOps Engineer: Kubernetes, инфраструктура и надёжность",
      "Запланировано",
    ],
    [
      "Кто положил пароль в репозиторий",
      "DevSecOps: безопасность на всём жизненном цикле",
      "Запланировано",
    ],
    [
      "Los Angeles",
      "Финальный проект безопасной инфраструктуры LS CLOUD",
      "Запланировано",
    ],
  ];
  return (
    <>
      <PageHeading
        eyebrow="NEXUS INFRASTRUCTURE"
        title="Карьерная кампания"
        text="От первого рабочего дня до сложных инженерных систем. Шаг за шагом."
      />
      <div className="campaign-list">
        {stages.map(([title, text, status], i) => (
          <div
            className={`campaign-stage panel ${i === 0 ? "current" : ""}`}
            key={title}
          >
            <span className="stage-number">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div>
              <span className="label">{status}</span>
              <h2>{title}</h2>
              <p>{text}</p>
              {i === 0 && (
                <>
                  <p className="muted">
                    Теория: {p.theoryLessonIds.length} из {lessons.length} ·
                    Практические навыки: ещё не подтверждены
                  </p>
                  <Link to="/academy" className="button primary">
                    Открыть главу
                  </Link>
                </>
              )}
            </div>
            {i === 0 ? <BookOpen size={28} /> : <Layers size={26} />}
          </div>
        ))}
      </div>
      <p className="muted">
        Это карта программы. Неопубликованные этапы пока недоступны; учебные
        ранги не означают коммерческий опыт.
      </p>
    </>
  );
}
function Skills() {
  const p = useProgress();
  return (
    <>
      <PageHeading
        eyebrow="ДОКАЗАТЕЛЬСТВА, А НЕ ГАЛОЧКИ"
        title="Компетенции"
        text="Теория — начало. Подтверждение требует самостоятельной практики и повторной проверки."
      />
      <div className="skill-grid">
        {lessons.map((l) => (
          <div className="panel skill-card" key={l.id}>
            <Network size={24} />
            <span
              className={`badge ${p.theoryLessonIds.includes(l.id) ? "green" : ""}`}
            >
              {p.theoryLessonIds.includes(l.id)
                ? "Теория изучена"
                : "Не изучен"}
            </span>
            <h2>{l.title}</h2>
            <p>{l.learningObjectives[0]}</p>
            <ul>
              <li>
                Теория:{" "}
                {p.theoryLessonIds.includes(l.id) ? "проверена" : "предстоит"}
              </li>
              <li>Самостоятельная практика: предстоит</li>
              <li>Объективная и отложенная проверки: предстоят</li>
            </ul>
            <Link to={`/lesson/${l.id}`} className="text-button">
              Перейти к материалу <ChevronRight size={16} />
            </Link>
          </div>
        ))}
      </div>
    </>
  );
}
function Review() {
  const qc = useQueryClient();
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState("");
  const [practice, setPractice] = useState(false);
  const { data: items = [] } = useQuery({
    queryKey: ["reviews"],
    queryFn: () => db.reviews.toArray(),
  });
  const now = new Date();
  const due = items.filter((i) => new Date(i.state.nextReviewAt) <= now);
  const current = (practice ? items : due)[0];
  const card = lessons
    .flatMap((l) => l.reviewCards)
    .find((c) => c.id === current?.id);
  async function rate(q: ReviewQuality) {
    if (!current) return;
    try {
      await db.reviews.put({
        ...current,
        state: scheduleReview(current.state, q, new Date().toISOString()),
      });
      setRevealed(false);
      setPractice(false);
      await qc.invalidateQueries({ queryKey: ["reviews"] });
    } catch {
      setError("Не удалось сохранить повторение");
    }
  }
  return (
    <>
      <PageHeading
        eyebrow="ЗАКРЕПЛЯЙТЕ ПОНИМАНИЕ"
        title="Интервальное повторение"
        text="Сначала вспомните ответ самостоятельно. Затем сравните его с разбором."
      />
      {error && <p role="alert">{error}</p>}
      <div className="review-summary">
        <span>{due.length} к повторению</span>
        <span>{items.length} карточек в вашей коллекции</span>
        <span>Интервалы: 1 · 3 · 7 · 14 · 30 · 60 дней</span>
      </div>
      {current && card ? (
        <div className="review-card panel">
          <span className="label">АКТИВНОЕ ВСПОМИНАНИЕ</span>
          <h2>{card.prompt}</h2>
          {revealed ? (
            <>
              <div className="review-answer">{card.answer}</div>
              <p>
                Оцените свой ответ честно. Эта самооценка не подтверждает
                практический навык.
              </p>
              <div className="button-row">
                <button
                  className="button secondary"
                  onClick={() => rate("again")}
                >
                  Не вспомнил(а)
                </button>
                <button
                  className="button secondary"
                  onClick={() => rate("hard")}
                >
                  С трудом
                </button>
                <button className="button primary" onClick={() => rate("good")}>
                  Вспомнил(а)
                </button>
              </div>
            </>
          ) : (
            <button
              className="button primary"
              onClick={() => setRevealed(true)}
            >
              Показать ответ
            </button>
          )}
        </div>
      ) : (
        <>
          <Empty
            icon={RotateCcw}
            title={
              items.length
                ? "На сегодня всё спокойно"
                : "Повторения начнутся с первого урока"
            }
            text={
              items.length
                ? `Ближайшее повторение: ${new Intl.DateTimeFormat("ru", { dateStyle: "medium" }).format(new Date(items.map((i) => i.state.nextReviewAt).sort()[0]))}. Просроченные карточки не отнимают XP.`
                : "Пройдите теоретическую проверку — карточки темы появятся здесь."
            }
          />
          {items.length > 0 ? (
            <button
              className="button secondary"
              onClick={() => setPractice(true)}
            >
              Повторить раньше срока
            </button>
          ) : (
            <Link to="/academy" className="button primary">
              Выбрать урок
            </Link>
          )}
        </>
      )}
    </>
  );
}
function Planner() {
  const qc = useQueryClient();
  const { data: settings } = useSettings();
  const [schedule, setSchedule] = useState<StudySchedule>(
    () => (settings.schedule as StudySchedule) || defaultSchedule,
  );
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (settings.schedule) setSchedule(settings.schedule as StudySchedule);
  }, [settings.schedule]);
  const days = Array.from({ length: 8 }, (_, i) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + i);
    return dayPlan(d.toISOString(), schedule);
  });
  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      await db.settings.put({ id: "schedule", value: schedule });
      await qc.invalidateQueries({ queryKey: ["settings"] });
      setMessage("Расписание сохранено");
    } catch {
      setMessage("Не удалось сохранить расписание");
    }
  }
  return (
    <>
      <PageHeading
        eyebrow="ОБУЧЕНИЕ В ВАШЕМ РИТМЕ"
        title="Учебный план"
        text="График 2/2 начинается с вашей смены, а не с понедельника."
      />
      <div className="planner-layout">
        <form className="panel form-panel" onSubmit={save}>
          <h2>Ваш рабочий цикл</h2>
          <label>
            Первый из двух рабочих дней
            <input
              required
              type="date"
              value={schedule.cycleStart}
              onChange={(e) =>
                setSchedule({ ...schedule, cycleStart: e.target.value })
              }
            />
          </label>
          <label>
            Часовой пояс
            <select
              value={schedule.timezone}
              onChange={(e) =>
                setSchedule({ ...schedule, timezone: e.target.value })
              }
            >
              <option>Asia/Yekaterinburg</option>
              <option>Europe/Moscow</option>
              <option>UTC</option>
            </select>
          </label>
          <label>
            Рабочий день, минут
            <input
              required
              type="number"
              min={0}
              max={240}
              value={schedule.workMinutes}
              onChange={(e) =>
                setSchedule({
                  ...schedule,
                  workMinutes: Number(e.target.value),
                })
              }
            />
          </label>
          <label>
            Свободный день, минут
            <input
              required
              type="number"
              min={0}
              max={240}
              value={schedule.offMinutes}
              onChange={(e) =>
                setSchedule({ ...schedule, offMinutes: Number(e.target.value) })
              }
            />
          </label>
          <button className="button primary">Сохранить расписание</button>
          <p role="status">{message}</p>
        </form>
        <div className="panel week-plan">
          <h2>Ближайшие дни</h2>
          {days.map((d, i) => (
            <div key={d.date}>
              <span className="calendar-date">
                {d.date.slice(8)}
                <small>
                  {i === 0
                    ? "сегодня"
                    : new Intl.DateTimeFormat("ru", {
                        weekday: "short",
                        timeZone: "UTC",
                      }).format(new Date(d.date))}
                </small>
              </span>
              <span>
                {d.isWorkDay ? "Рабочая смена" : "Свободный день"}
                <small>
                  {i === 0
                    ? "Теория и самостоятельная проверка"
                    : "Учебное окно"}
                </small>
              </span>
              <strong>{d.minutes} мин</strong>
            </div>
          ))}
          <p className="muted">
            Это доступное время. Автоматическое распределение уроков, отпусков и
            пропусков — следующая задача планировщика.
          </p>
        </div>
      </div>
    </>
  );
}
function Labs() {
  return (
    <>
      <PageHeading
        eyebrow="ОТ ПОНИМАНИЯ К ПРАКТИКЕ"
        title="Лаборатории"
        text="Настоящие команды требуют настоящего изолированного окружения."
      />
      <div className="panel lab-unavailable">
        <div className="lab-icon">
          <Terminal size={40} />
        </div>
        <span className="badge">ЛОКАЛЬНЫЙ LINUX · DOCKER</span>
        <h2>Подготовьте рабочее место</h2>
        <p>
          Облачное приложение не подключено к локальному агенту. Терминал
          появится после настройки реального окружения; сейчас команды здесь не
          исполняются.
        </p>
        <div className="requirements">
          <div>
            <CheckCircle2 size={18} />
            <span>Mac с Apple Silicon и Docker</span>
          </div>
          <div>
            <ShieldCheck size={18} />
            <span>Изолированные учебные контейнеры</span>
          </div>
          <div>
            <ExternalLink size={18} />
            <span>Локальный интерфейс и проверка результата</span>
          </div>
        </div>
        <h3>Запуск из каталога проекта</h3>
        <pre>
          <code>npm run agent</code>
        </pre>
        <p>
          Откройте loopback-адрес и подтвердите сопряжение кодом из терминала.
          Диагностика агента покажет доступность Docker. Инструкция находится в
          docs/LABORATORIES.md.
        </p>
        <small className="muted">
          На iPhone доступны теория, тесты и повторения. Docker-лаборатории
          требуют компьютера.
        </small>
      </div>
    </>
  );
}
function Career() {
  const p = useProgress();
  const [role, setRole] = useState("sysadmin");
  return (
    <>
      <PageHeading
        eyebrow="ПЕРВАЯ РАБОТА — ПОШАГОВАЯ ЦЕЛЬ"
        title="Карьерный центр"
        text="Учебные критерии помогают увидеть пробелы. Они не гарантируют оффер или зарплату."
      />
      <div className="tabs">
        <button
          className={role === "sysadmin" ? "active" : ""}
          onClick={() => setRole("sysadmin")}
        >
          Системный администратор
        </button>
        <button
          className={role === "devops" ? "active" : ""}
          onClick={() => setRole("devops")}
        >
          Junior DevOps
        </button>
      </div>
      <div className="panel career-summary">
        <Target size={32} />
        <div>
          <span className="label">ПРОДОЛЖАЕТСЯ ПОДГОТОВКА</span>
          <h2>
            {role === "sysadmin"
              ? "Первая работа системным администратором"
              : "Первая работа Junior DevOps"}
          </h2>
          <p>
            0 подтверждённых обязательных навыков. {p.theoryLessonIds.length}{" "}
            начальных теоретических проверок пройдено.
          </p>
          <p className="muted">
            70 000 ₽ на руки — личный ориентир, не оценка рынка и не обещание
            результата.
          </p>
        </div>
      </div>
      <div className="section-title">
        <h2>Ключевые направления</h2>
      </div>
      <div className="career-matrix">
        {(role === "sysadmin"
          ? [
              "Основы IT",
              "Linux и Bash",
              "Сетевые технологии",
              "Windows и Active Directory",
              "Резервное копирование",
              "Диагностика и поддержка",
            ]
          : [
              "Основы IT",
              "Linux и сети",
              "Git, Bash и Python",
              "Docker и Compose",
              "Nginx и CI/CD",
              "Ansible и мониторинг",
            ]
        ).map((s, i) => (
          <div key={s} className="panel">
            <span>{String(i + 1).padStart(2, "0")}</span>
            <strong>{s}</strong>
            <span className="badge">Предстоит</span>
          </div>
        ))}
      </div>
      <div className="insight">
        <BriefcaseBusiness size={25} />
        <div>
          <strong>Начинать поиск можно до окончания всей программы</strong>
          <p>
            Сейчас готовятся матрицы компетенций и трекер вакансий. Они будут
            опираться на подтверждённую практику. Вы можете самостоятельно
            откликаться в любой момент.
          </p>
        </div>
      </div>
    </>
  );
}
function SettingsPage() {
  const qc = useQueryClient();
  const { data: settings } = useSettings();
  const [name, setName] = useState(String(settings.name || ""));
  const [status, setStatus] = useState("");
  useEffect(() => setName(String(settings.name || "")), [settings.name]);
  async function backup() {
    try {
      const data = await exportData();
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = `academy-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatus(
        "Резервная копия экспортирована. Храните её в безопасном месте.",
      );
    } catch {
      setStatus("Экспорт не выполнен");
    }
  }
  async function restore(file?: File) {
    if (!file) return;
    if (file.size > 10_000_000) {
      setStatus("Файл больше 10 МБ");
      return;
    }
    try {
      const count = await importData(JSON.parse(await file.text()));
      await qc.invalidateQueries();
      setStatus(
        `История объединена: ${count} событий. Заметки, настройки и повторения восстановлены; локальные значения при конфликте сохранены.`,
      );
    } catch (e) {
      setStatus(
        e instanceof Error ? e.message : "Не удалось импортировать файл",
      );
    }
  }
  return (
    <>
      <PageHeading
        eyebrow="ЛИЧНОЕ ПРОСТРАНСТВО"
        title="Настройки"
        text="Ваши данные сохраняются локально в этом браузере. Управляйте ими осознанно."
      />
      <div className="settings-grid">
        <PersonalizationSettings value={settings.personalization} />
        <section className="panel form-panel">
          <h2>Профиль ученика</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await db.settings.put({ id: "name", value: name });
                await qc.invalidateQueries({ queryKey: ["settings"] });
                setStatus("Имя сохранено");
              } catch {
                setStatus("Не удалось сохранить имя");
              }
            }}
          >
            <label>
              Как к вам обращаться
              <input
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ваше имя"
              />
            </label>
            <button className="button primary">Сохранить</button>
          </form>
        </section>
        <section className="panel form-panel">
          <h2>Сохранение и резервная копия</h2>
          <p>
            Локальный режим не требует аккаунта. Если очистить данные браузера,
            история может пропасть. Экспортируйте её регулярно.
          </p>
          <div className="button-row">
            <button className="button secondary" onClick={backup}>
              <Download size={17} />
              Экспорт данных
            </button>
            <label className="button secondary upload">
              <Upload size={17} />
              Импорт истории
              <input
                type="file"
                accept="application/json"
                onChange={(e) => restore(e.target.files?.[0])}
              />
            </label>
          </div>
          <p className="muted">
            Экспорт включает события, заметки, настройки и повторения. Импорт
            объединяет историю попыток, заметки, настройки и повторения без
            удаления существующих данных.
          </p>
        </section>
        <section className="panel form-panel">
          <h2>Облачный аккаунт</h2>
          <span className="badge">НЕ НАСТРОЕН</span>
          <p>
            Supabase Auth и синхронизация ещё не подключены. Данные доступны
            только на этом устройстве. Авторизация не имитируется.
          </p>
        </section>
        <section className="panel form-panel">
          <h2>Дополнительные интеграции</h2>
          <p>Telegram: не настроен.</p>
          <p>
            ИИ-наставник: ручная передача контекста в ChatGPT со страницы урока.
            Платный API не используется.
          </p>
          <Link to="/planner" className="text-button">
            Изменить учебный график <ChevronRight size={16} />
          </Link>
        </section>
      </div>
      <p role="status" className="status-message">
        {status}
      </p>
    </>
  );
}
const root = document.getElementById("root");
if (root)
  createRoot(root).render(
    <React.StrictMode>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </QueryClientProvider>
    </React.StrictMode>,
  );
if ("serviceWorker" in navigator && import.meta.env.PROD)
  window.addEventListener("load", () =>
    navigator.serviceWorker.register("/sw.js").catch(() => {}),
  );
