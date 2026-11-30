import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { db, defaultSchedule, scheduleSchema } from "./storage";
import lessons from "../../../content/lessons/index.json";
import {
  dateInTimezone,
  type StudySchedule,
} from "../../../packages/domain/src";
import {
  buildStudyWeek,
  weekDates,
  DAILY_PRESETS,
  type StudyTask,
} from "../../../packages/domain/src/planner";
const names = {
  theory: "Теория",
  practice: "Самостоятельная практика",
  lab: "Реальная лаборатория",
  review: "Повторение",
  break: "Перерыв",
};
export default function Planner() {
  const qc = useQueryClient();
  const [schedule, setSchedule] = useState<StudySchedule>({
    ...defaultSchedule,
  });
  const [message, setMessage] = useState("");
  const [fatigued, setFatigued] = useState(false);
  const [labAvailable, setLabAvailable] = useState(false);
  const { data: stored, isError } = useQuery({
    queryKey: ["planner-schedule"],
    queryFn: () => db.settings.get("schedule"),
  });
  const { data: events = [] } = useQuery({
    queryKey: ["events"],
    queryFn: () => db.events.toArray(),
  });
  const { data: reviews = [] } = useQuery({
    queryKey: ["planner-reviews"],
    queryFn: () => db.reviews.toArray(),
  });
  useEffect(() => {
    if (stored) {
      const parsed = scheduleSchema.safeParse(stored.value);
      if (parsed.success) setSchedule(parsed.data);
    }
  }, [stored]);
  const parsedSchedule = scheduleSchema.safeParse(schedule);
  const effectiveSchedule: StudySchedule = parsedSchedule.success
    ? parsedSchedule.data
    : defaultSchedule;
  const today = dateInTimezone(new Date(), effectiveSchedule.timezone);
  const dates = weekDates(today, effectiveSchedule.timezone);
  const published = lessons.filter((l) => l.publicationStatus === "published");
  const theoryDone = published.filter((l) =>
    l.assessmentIds.every((id) =>
      events.some(
        (e) => e.lessonId === l.id && e.assessmentId === id && e.correct,
      ),
    ),
  );
  const studiedSkillIds = theoryDone.flatMap((l) => l.skillIds);
  const tasks: StudyTask[] = published.flatMap((l) => [
    {
      id: `${l.id}:theory`,
      title: l.title,
      kind: "theory" as const,
      estimatedMinutes: l.estimatedMinutes,
      prerequisiteSkillIds: l.prerequisites.flatMap(
        (id) => published.find((p) => p.id === id)?.skillIds ?? [],
      ),
      difficulty: "beginner" as const,
    },
    {
      id: `${l.id}:practice`,
      title: `Объясните и примените: ${l.title}`,
      kind: "practice" as const,
      estimatedMinutes: Math.max(15, Math.round(l.estimatedMinutes * 0.8)),
      prerequisiteSkillIds: l.skillIds,
      difficulty: "beginner" as const,
    },
    ...l.labIds.map((id) => ({
      id: `${l.id}:lab:${id}`,
      title: `Практика в Linux: ${l.title}`,
      kind: "lab" as const,
      estimatedMinutes: 30,
      prerequisiteSkillIds: l.skillIds,
      difficulty: "beginner" as const,
    })),
  ]);
  for (const r of reviews.filter(
    (r) => r.state.nextReviewAt <= new Date().toISOString(),
  ))
    tasks.unshift({
      id: `review:${r.id}`,
      title: "Вспомните понятие и сравните ответ",
      kind: "review",
      estimatedMinutes: 5,
      prerequisiteSkillIds: [],
      difficulty: "beginner",
    });
  const days = buildStudyWeek(today, effectiveSchedule, tasks, {
    studiedSkillIds,
    completedTaskIds: theoryDone.map((l) => `${l.id}:theory`),
    fatigued,
    labAvailable,
  });
  const weeklyMinutes = days.reduce((sum, d) => sum + d.budgetMinutes, 0);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const parsed = scheduleSchema.safeParse(schedule);
    if (!parsed.success) {
      setMessage(
        "Проверьте даты и минуты: ежедневный базовый режим 120–240 минут, отдельный день можно оставить для отдыха.",
      );
      return;
    }
    try {
      await db.settings.put({ id: "schedule", value: parsed.data });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["settings"] }),
        qc.invalidateQueries({ queryKey: ["planner-schedule"] }),
      ]);
      setMessage(
        "Расписание сохранено. Пропуски не создают учебного долга или штрафа.",
      );
    } catch {
      setMessage(
        "Не удалось сохранить расписание. Проверьте хранилище браузера.",
      );
    }
  }
  function setDailyMinutes(minutes: number) {
    setSchedule((s) => ({ ...s, mode: "daily", dailyMinutes: minutes }));
    setMessage("");
  }
  return (
    <>
      <div className="page-intro">
        <div>
          <div className="eyebrow">ЕЖЕДНЕВНО · БЕЗ ГОНКИ</div>
          <h1>
            Учебный план<span className="heading-dot">.</span>
          </h1>
          <p>
            По умолчанию — 3 часа каждый день, 21 час в неделю. Отдых можно
            выбрать в любой день.
          </p>
        </div>
      </div>
      {isError && (
        <p role="alert" className="error-box">
          Не удалось загрузить сохранённый план. Пока показаны настройки по
          умолчанию.
        </p>
      )}
      <div className="planner-layout">
        <form className="panel form-panel" onSubmit={save}>
          <h2>Ваш ритм обучения</h2>
          <label>
            Режим расписания
            <select
              value={schedule.mode ?? "shift"}
              onChange={(e) =>
                setSchedule({
                  ...schedule,
                  mode: e.target.value as "daily" | "shift",
                })
              }
            >
              <option value="daily">Ежедневное обучение</option>
              <option value="shift">Дополнительный график 2/2</option>
            </select>
          </label>
          {(schedule.mode ?? "shift") === "daily" ? (
            <>
              <label>
                Базовая нагрузка
                <select
                  value={schedule.dailyMinutes ?? 180}
                  onChange={(e) => setDailyMinutes(Number(e.target.value))}
                >
                  {Object.entries(DAILY_PRESETS).map(([key, min]) => (
                    <option key={key} value={min}>
                      {min / 60} часа в день · {(min * 7) / 60} часов в неделю
                    </option>
                  ))}
                </select>
              </label>
              <p className="muted">
                Минимальная — 2 часа, стандартная — 3, интенсивная — 4.
                Длительность не меняет сложность или критерии проверки.
              </p>
            </>
          ) : (
            <>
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
                Рабочая смена, минут
                <input
                  type="number"
                  min={0}
                  max={240}
                  value={schedule.workMinutes ?? 90}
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
                  type="number"
                  min={0}
                  max={240}
                  value={schedule.offMinutes ?? 180}
                  onChange={(e) =>
                    setSchedule({
                      ...schedule,
                      offMinutes: Number(e.target.value),
                    })
                  }
                />
              </label>
              <p className="muted">
                Сохранённые ранее планы 2/2 не изменены автоматически.
              </p>
            </>
          )}
          <label>
            Часовой пояс
            <select
              value={schedule.timezone ?? "Asia/Yekaterinburg"}
              onChange={(e) =>
                setSchedule({ ...schedule, timezone: e.target.value })
              }
            >
              <option>Asia/Yekaterinburg</option>
              <option>Europe/Moscow</option>
              <option>UTC</option>
            </select>
          </label>
          <h3>Ближайшие семь дней</h3>
          {dates.map((date) => (
            <label key={date}>
              {date} · минут (0 — добровольный отдых)
              <input
                type="number"
                min={0}
                max={240}
                value={days.find((d) => d.date === date)!.budgetMinutes}
                onChange={(e) =>
                  setSchedule({
                    ...schedule,
                    overrides: {
                      ...schedule.overrides,
                      [date]: Number(e.target.value),
                    },
                  })
                }
              />
            </label>
          ))}
          <button className="button primary">Сохранить расписание</button>
          <p role="status">{message}</p>
        </form>
        <section className="panel form-panel">
          <h2>{weeklyMinutes / 60} часов на ближайшую неделю</h2>
          <label className="checkbox-label" style={{ flexDirection: "row" }}>
            <input
              type="checkbox"
              checked={fatigued}
              onChange={(e) => setFatigued(e.target.checked)}
            />
            Я устал(а): сегодня лучше повторить знакомое
          </label>
          <label className="checkbox-label" style={{ flexDirection: "row" }}>
            <input
              type="checkbox"
              checked={labAvailable}
              onChange={(e) => setLabAvailable(e.target.checked)}
            />
            Доступен компьютер с настроенной лабораторией
          </label>
          <p className="muted">
            Это ваш выбор доступности, а не подтверждение подключения агента.
            Без компьютера лаборатории не назначаются.
          </p>
          {days.map((day, index) => (
            <section
              key={day.date}
              style={{ borderTop: "1px solid var(--line)", padding: "18px 0" }}
            >
              <h3>
                {index === 0 ? "Сегодня" : day.date} · {day.budgetMinutes} мин
              </h3>
              {day.rest ? (
                <p>Добровольный отдых. Прогресс и XP сохранены.</p>
              ) : (
                <>
                  <ol style={{ paddingLeft: "22px", listStyle: "decimal" }}>
                    {day.blocks.map((b, i) => (
                      <li
                        key={`${b.taskId ?? "break"}:${i}`}
                        style={{ marginBottom: "12px", lineHeight: 1.7 }}
                      >
                        <strong>
                          {names[b.kind]} · {b.minutes} мин
                        </strong>
                        <br />
                        {b.title}
                        {b.taskId && b.kind !== "break" && (
                          <>
                            <br />
                            <Link
                              className="text-button"
                              to={
                                b.kind === "review"
                                  ? "/review"
                                  : `/lesson/${b.taskId.split(":")[0]}`
                              }
                            >
                              Открыть материал
                            </Link>
                          </>
                        )}
                      </li>
                    ))}
                  </ol>
                  {day.unallocatedMinutes > 0 && (
                    <p className="muted">
                      Свободно {day.unallocatedMinutes} мин: доступных задач на
                      изученные prerequisites пока недостаточно. Можно сделать
                      перерыв; новые технологии не назначаются ради заполнения
                      часов.
                    </p>
                  )}
                </>
              )}
            </section>
          ))}
          <p className="muted">
            После пропуска оставшиеся задачи распределяются заново от
            сегодняшнего дня; нагрузка не удваивается. Перерывы — 10 минут после
            50 минут работы. При усталости доступны только повторения; сейчас
            этот выбор применяется ко всему показанному плану.
          </p>
          <h3>Темп и карьерный ориентир</h3>
          <p>
            Недостаточно измеренных учебных сессий для настройки темпа и
            подтверждённых практических компетенций для даты готовности. Оценки
            длительности уроков — стартовая гипотеза, а не фактическая скорость
            и не дата оффера.
          </p>
        </section>
      </div>
    </>
  );
}
