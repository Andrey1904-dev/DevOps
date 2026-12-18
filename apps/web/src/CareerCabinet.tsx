import { JuniorPath } from "./JuniorPath";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import lessons from "../../../content/lessons/index.json";
import type { LearningProgress } from "../../../packages/domain/src";
import { db } from "./storage";
import {
  applicationStatuses,
  careerRecord,
  type Application,
  type CareerRecord,
} from "./careerRecords";

type Role = "sysadmin" | "devops";
type Direction = [string, string, string[]];
const common: Direction[] = [
  [
    "Linux и доступ",
    "Определи пользователя процесса и выдай группе минимальные права.",
    ["linux-identity", "linux-access"],
  ],
  [
    "Диагностика",
    "Восстанови остановленный процесс и объясни сбой по журналу.",
    ["linux-signals", "linux-logs"],
  ],
  [
    "Компьютерные сети",
    "Различи сбой разрешения имени и недоступность сервиса.",
    ["network-names-web", "network-loopback"],
  ],
];
const matrix: Record<Role, Direction[]> = {
  sysadmin: [
    ...common,
    [
      "Передача смены",
      "Подготовь проверяемую копию и сохрани исходные данные.",
      ["first-day-finale"],
    ],
    [
      "Windows и AD",
      "Проверь членство в группах и эффективный доступ к общей папке.",
      [],
    ],
    [
      "Поддержка пользователей",
      "Задокументируй симптом, влияние, исправление и проверку со стороны пользователя.",
      [],
    ],
  ],
  devops: [
    ...common,
    [
      "Контейнеры",
      "Объясни границу изоляции и воспроизведи запуск приложения.",
      ["compose-foundations"],
    ],
    [
      "Git и автоматизация",
      "Покажи историю изменения скрипта и тест отказа.",
      ["git-branches", "bash-safe-backup"],
    ],
    [
      "Выпуск и откат",
      "Проверь состояние сервиса после выпуска и верни рабочую версию.",
      ["registry-release-lab"],
    ],
  ],
};
const projects = [
  {
    id: "handoff",
    name: "Передача смены LS CLOUD",
    lesson: "first-day-finale",
    assignment:
      "Подготовь пакет для дежурного, которому предстоит восстановить рабочую конфигурацию. Передай ему описание расположения файлов и сохранённую отдельную копию. Проверь инструкцию на свежем экземпляре лаборатории.",
    criteria:
      "Приложи дерево исходных и восстановленных файлов, результат сравнения содержимого и объяснение, что потеряется при удалении временного контейнера.",
  },
  {
    id: "incident",
    name: "Отчёт о сбое доставки NEXUS",
    lesson: "linux-logs",
    assignment:
      "Разбери отказ учебной доставки от первого обращения до проверки заказа. Запиши исходный симптом, две правдоподобные причины и наблюдение, которым ты исключил одну из них.",
    criteria:
      "Приложи строки журнала с временем, результат повторного запуска и проверку доставленного файла. Укажи предел вывода: какие проблемы этот эксперимент не проверял.",
  },
] as const;
type Save = (row: CareerRecord) => Promise<void>;
function Draft({
  id,
  rows,
  save,
  label,
  instruction,
}: {
  id: string;
  rows: CareerRecord[];
  save: Save;
  label: string;
  instruction: string;
}) {
  const row = rows.find((r) => r.id === id);
  const saved = row && "text" in row.value ? row.value.text : "";
  const [edit, setEdit] = useState<string | null>(null),
    [status, setStatus] = useState("");
  const value = edit ?? saved;
  return (
    <form
      className="form-panel"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await save({
            id,
            value: { text: value, updatedAt: new Date().toISOString() },
          });
          setEdit(null);
          setStatus("Сохранено");
        } catch {
          setStatus("Не удалось сохранить запись");
        }
      }}
    >
      <p>{instruction}</p>
      <label>
        {label}
        <textarea
          rows={5}
          maxLength={24000}
          value={value}
          onChange={(e) => {
            setEdit(e.target.value);
            setStatus("");
          }}
        />
      </label>
      <button className="secondary-button">Сохранить</button>
      <span aria-live="polite">{status}</span>
    </form>
  );
}
function Applications({ rows, save }: { rows: CareerRecord[]; save: Save }) {
  const [status, setStatus] = useState("");
  const list = rows
    .flatMap((r) =>
      "company" in r.value ? [{ id: r.id, value: r.value }] : [],
    )
    .sort((a, b) => b.value.date.localeCompare(a.value.date));
  return (
    <section className="panel form-panel">
      <h2>Отклики</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            fields = new FormData(form);
          const get = (name: string) => String(fields.get(name) ?? "").trim();
          try {
            await save({
              id: "career:application:" + crypto.randomUUID(),
              value: {
                company: get("company"),
                position: get("position"),
                source: get("source"),
                region: get("region"),
                pay: get("pay"),
                requirements: get("requirements"),
                date: get("date"),
                status: "Выбрана",
                updatedAt: new Date().toISOString(),
              },
            });
            form.reset();
            setStatus("Вакансия добавлена");
          } catch {
            setStatus("Проверь поля вакансии и попробуй снова");
          }
        }}
      >
        <label>
          Компания
          <input required maxLength={150} name="company" />
        </label>
        <label>
          Должность
          <input required maxLength={200} name="position" />
        </label>
        <label>
          Источник вакансии
          <input required maxLength={1000} name="source" />
        </label>
        <label>
          Дата выбора
          <input type="date" name="date" required />
        </label>
        <label>
          Регион или удалённый формат
          <input name="region" maxLength={150} />
        </label>
        <label>
          Зарплата и условия до или после налогов
          <input name="pay" maxLength={120} />
        </label>
        <label>
          Обязательные требования
          <textarea name="requirements" maxLength={2000} />
        </label>
        <button className="primary-button">Добавить вакансию</button>
      </form>
      {list.map(({ id, value }) => (
        <article key={id}>
          <h3>
            {value.position} · {value.company}
          </h3>
          <p>
            {[value.date, value.region, value.pay].filter(Boolean).join(" · ")}
          </p>
          <p>{value.source}</p>
          <p>{value.requirements}</p>
          <label>
            Этап отклика
            <select
              value={value.status}
              onChange={async (e) => {
                try {
                  await save({
                    id,
                    value: {
                      ...value,
                      status: e.target.value as Application["status"],
                      updatedAt: new Date().toISOString(),
                    },
                  });
                  setStatus("Этап сохранён");
                } catch {
                  setStatus("Не удалось сохранить этап");
                }
              }}
            >
              {applicationStatuses.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </article>
      ))}
      <p aria-live="polite">{status}</p>
    </section>
  );
}
export default function CareerCabinet({
  progress,
}: {
  progress: LearningProgress;
}) {
  const qc = useQueryClient(),
    [role, setRole] = useState<Role>("sysadmin"),
    [tab, setTab] = useState("Навыки"),
    [lessonId, setLessonId] = useState(lessons[0].id),
    [index, setIndex] = useState(0);
  const query = useQuery({
    queryKey: ["career-records"],
    queryFn: async () =>
      (await db.settings.where("id").startsWith("career:").toArray()).map((r) =>
        careerRecord.parse(r),
      ),
  });
  async function save(row: CareerRecord) {
    await db.settings.put(careerRecord.parse(row));
    await qc.invalidateQueries({ queryKey: ["career-records"] });
  }
  const rows = query.data ?? [],
    lesson = lessons.find((l) => l.id === lessonId)!;
  return (
    <>
      <div className="page-intro">
        <h1>Карьерный центр</h1>
        <p>
          Выбери направление для резюме. Практический маршрут общий.
        </p>
      </div>
      <label>
        Карьерный маршрут
        <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
          <option value="sysadmin">Младший Linux-администратор</option>
          <option value="devops">Junior DevOps</option>
        </select>
      </label>
      <div className="tabs">
        {["Навыки", "Собеседование", "Портфолио", "Резюме", "Отклики"].map(
          (t) => (
            <button
              key={t}
              aria-pressed={tab === t}
              className={tab === t ? "active" : ""}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ),
        )}
      </div>
      {tab === "Навыки" ? (
        <>
          <JuniorPath passed={progress.practicalLessonIds}/>
          <details className="panel">
            <summary>Дополнительные ориентиры по выбранной роли</summary>
        <div className="skill-grid">
          {matrix[role].map(([title, task, ids]) => (
            <section className="panel skill-card" key={title}>
              <h2>{title}</h2>
              <p>{task}</p>
              {ids.length ? (
                <ul>
                  {ids.map((id) => (
                    <li key={id}>
                      <Link to={"/lesson/" + id}>
                        {lessons.find((l) => l.id === id)?.title}
                      </Link>{" "}
                      ·{" "}
                      {progress.practicalLessonIds.includes(id)
                        ? "есть проверка лаборатории"
                        : progress.theoryLessonIds.includes(id)
                          ? "пройдена теория"
                          : "предстоит"}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Для оценки понадобится отдельная практическая работа.</p>
              )}
            </section>
          ))}
        </div>
          </details>
        </>
      ) : query.isError ? (
        <p role="alert">Не удалось загрузить карьерные записи.</p>
      ) : query.isPending ? (
        <p>Загружаю записи…</p>
      ) : tab === "Собеседование" ? (
        <section className="panel form-panel">
          <h2>Тренировка ответа</h2>
          <label>
            Тема
            <select
              value={lessonId}
              onChange={(e) => {
                setLessonId(e.target.value);
                setIndex(0);
              }}
            >
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
          </label>
          <h3>{lesson.interviewQuestions[index]}</h3>
          <Draft
            key={lessonId + ":" + index}
            id={"career:interview:" + lessonId + ":" + index}
            rows={rows}
            save={save}
            label="Твой ответ"
            instruction="Сформулируй ответ своими словами. Приведи пример из лаборатории и назови наблюдение, которое заставило бы тебя изменить вывод."
          />
          <Link to={"/lesson/" + lessonId}>Свериться с уроком</Link>
          {lesson.interviewQuestions.length > 1 && (
            <button
              className="secondary-button"
              onClick={() =>
                setIndex((index + 1) % lesson.interviewQuestions.length)
              }
            >
              Следующий вопрос
            </button>
          )}
        </section>
      ) : tab === "Портфолио" ? (
        <div className="skill-grid">
          {projects.map((pr) => (
            <section className="panel" key={pr.id}>
              <h2>{pr.name}</h2>
              <p>{pr.assignment}</p>
              <Link to={"/lesson/" + pr.lesson}>Подготовительный урок</Link>
              <Draft
                id={"career:project:" + pr.id}
                rows={rows}
                save={save}
                label="Отчёт, путь к артефактам и выводы"
                instruction={pr.criteria}
              />
            </section>
          ))}
        </div>
      ) : tab === "Резюме" ? (
        <section className="panel">
          <h2>
            Резюме ·{" "}
            {role === "sysadmin" ? "Системный администратор" : "Junior DevOps"}
          </h2>
          <Draft
            key={role}
            id={"career:resume:" + role}
            rows={rows}
            save={save}
            label="Текст резюме"
            instruction="Укажи цель, навыки и учебные проекты. Для каждого проекта опиши свою задачу, действие и проверенный результат. Коммерческий опыт укажи отдельно, если он есть."
          />
        </section>
      ) : (
        <Applications rows={rows} save={save} />
      )}
    </>
  );
}
