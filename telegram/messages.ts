import { createHash } from "node:crypto";
import curriculum from "../browser-release/content/service-route.json" with { type: "json" };

// No task inputs, answers or upcoming plot. The Academy alone resolves resume.
export const home = "https://andrey1904-dev.github.io/DevOps/?resume=1";
export const menu = [
  "Продолжить миссию",
  "Мой прогресс",
  "Повторить за 2 минуты",
  "Настроить уведомления",
];
export const keyboard = {
  keyboard: menu.map((text) => [{ text }]),
  resize_keyboard: true,
};
export type Settings = {
  enabled: boolean;
  paused: boolean;
  resume_note: boolean;
  zone: string;
  weekdays: string;
  at_time: string;
};
export type Link = Settings & {
  owner_id: string;
  chat: string;
  last_active: Date | null;
  last_exam: string | null;
  exam_at: Date | null;
  study_days: string[];
  review_index: number;
  steps: Record<string, number> | null;
};
export type Post = { template: string; text: string };
export const digest = (s: string) => createHash("sha256").update(s).digest();
export function local(instant: Date, zone: string) {
  const fmt = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const [day, time] = fmt.format(instant).split(" ");
  return {
    day,
    time,
    weekday: String(new Date(day + "T00:00Z").getUTCDay() || 7),
  };
}
export function settings(s: Settings) {
  return [
    s.enabled
      ? s.paused
        ? "Пауза"
        : "Уведомления включены"
      : "Уведомления выключены",
    s.at_time + " · " + s.zone + " · дни " + s.weekdays.split("").join(", "),
    "Измени любой параметр отдельной командой. Примеры",
    "/time 18:30\n/zone Asia/Yekaterinburg\n/days 1,3,5",
    "1 — понедельник, 7 — воскресенье. Остальные дни тихие.",
    "/on — согласен на одно сообщение в день по расписанию, если сегодня не было отмечено занятия. Офлайн-занятие может быть не видно.",
    "/pause — пауза · /resume — продолжить рассылку · /off — отключить · /unlink — отвязать",
  ].join("\n");
}
export function adjust(s: Settings, text: string): Settings | null {
  const { enabled, paused, resume_note, zone, at_time, weekdays } = s;
  const next = { enabled, paused, resume_note, zone, at_time, weekdays };
  if (text === "/on")
    return {
      ...next,
      enabled: true,
      paused: false,
      resume_note: paused || resume_note,
    };
  if (text === "/off")
    return { ...next, enabled: false, paused: false, resume_note: false };
  if (text === "/pause" && enabled) return { ...next, paused: true };
  if (text === "/resume" && enabled && paused)
    return { ...next, paused: false, resume_note: true };
  if (/^\/time ([01]\d|2[0-3]):[0-5]\d$/.test(text))
    return { ...next, at_time: text.slice(6) };
  if (/^\/days [1-7](,[1-7]){0,6}$/.test(text))
    return {
      ...next,
      weekdays: [...new Set(text.slice(6).split(","))].sort().join(""),
    };
  if (/^\/zone (UTC|[A-Za-z_]+\/[A-Za-z_+0-9/-]{1,60})$/.test(text)) {
    try {
      const id = text.slice(6);
      local(new Date(), id);
      return { ...next, zone: id };
    } catch {
      return null;
    }
  }
  return null;
}
const topics = curriculum.map(({ id, title, question }) => ({
  id,
  title,
  question,
}));
function done(l: Link) {
  return topics.filter((t) => l.steps?.[t.id] === 4);
}
export function progress(l: Link) {
  if (!l.steps)
    return "В аккаунте пока нет копии. В Academy сохрани прогресс через «Профиль».";
  const count = done(l).length;
  const started = topics.filter((t) =>
    [1, 2, 3].includes(l.steps?.[t.id] ?? 0),
  ).length;
  return (
    "По последней сохранённой копии сдано мини-экзаменов " +
    count +
    " из " +
    topics.length +
    ". В работе — " +
    started +
    ". Лаборатории и защита проверяются в Academy."
  );
}
export function review(l: Link, index: number) {
  const completed = done(l);
  if (!completed.length) return null;
  const topic = completed[index % completed.length];
  return {
    template: "review-" + topic.id,
    text:
      "Две минуты · " +
      topic.title +
      "\n" +
      topic.question +
      "\nСначала ответь по памяти. Назови наблюдение, которым проверишь свой вывод.",
  };
}
const brief = [
  "Прочитай условие и назови результат, который сможешь показать в конце.",
  "Найди в примере входные данные и результат. Что связывает их?",
  "Выбери один незнакомый термин. Объясни своими словами, зачем он нужен в этой задаче.",
  "Сравни две строки примера. Какая деталь меняет вывод?",
  "Назови первое наблюдение, с которого начнёшь проверку.",
  "Перед действием запиши, что должно измениться и что должно сохраниться.",
  "Представь, что передаёшь смену. Какой один факт нужен коллеге?",
  "Сначала сформулируй, как отличишь успех от ошибки.",
  "Назови предположение и способ проверить его без лишних изменений.",
  "Определи, где проходит этот шаг — на странице или в лаборатории.",
  "Каких данных недостаточно для уверенного вывода? Найди их в условии.",
  "Проверь, к какой попытке относится каждое наблюдение.",
  "Разбери пример без подсказки, затем сравни своё объяснение с разбором.",
  "Какой результат мог бы опровергнуть первую догадку?",
  "Открой текущий шаг и сформулируй один вопрос к нему.",
  "Попробуй описать задачу с точки зрения человека, который ждёт результата.",
];
export function due(l: Link, now: Date) {
  const { day, weekday, time } = local(now, l.zone);
  return (
    l.enabled &&
    !l.paused &&
    l.weekdays.includes(weekday) &&
    time === l.at_time &&
    (!l.last_active || local(l.last_active, l.zone).day !== day)
  );
}
export function candidates(l: Link, now: Date): Post[] {
  const { weekday, day } = local(now, l.zone);
  const completed = done(l);
  const posts: Post[] = [];
  if (l.weekdays.endsWith(weekday)) {
    const from = new Date(Date.parse(day) - 6 * 86400000)
      .toISOString()
      .slice(0, 10);
    const days = l.study_days.filter((d) => d >= from && d <= day).length;
    posts.push({
      template: "week-" + (Math.floor(Date.parse(day) / 604800000) % 3),
      text:
        "Итог за 7 дней до " +
        day +
        ". Дней с отмеченными учебными действиями — " +
        days +
        ". " +
        progress(l) +
        "\nКакой навык ты хочешь повторить?",
    });
  }
  if (l.resume_note || (l.last_active && +now - +l.last_active >= 5 * 86400000))
    posts.push({
      template: "return",
      text: "С возвращением. Начни с одного знакомого примера. Догонять пропущенные дни не нужно.",
    });
  const achievement = completed.find((t) => t.id === l.last_exam);
  if (achievement && l.exam_at && +now - +l.exam_at < 3 * 86400000)
    posts.push({
      template: "lucia-" + achievement.id,
      text:
        "Лусия · В твоём журнале появился сданный мини-экзамен «" +
        achievement.title +
        "». Как бы ты объяснил результат коллеге в двух предложениях?",
    });
  const rehearsals = completed
    .map((_, i) => review(l, i)!)
    .slice(-14)
    .reverse();
  if (Math.floor(Date.parse(day) / 86400000) % 2 === 0)
    posts.push(...rehearsals);
  const active = topics.find((t) => [1, 2, 3].includes(l.steps?.[t.id] ?? 0));
  const step = active && l.steps?.[active.id];
  const cue =
    step === 1
      ? "Перед мини-тестом"
      : step === 2
        ? "Перед практикой"
        : step === 3
          ? "Перед самостоятельным разбором"
          : "К следующему шагу";
  posts.push(
    ...brief.map((line, i) => ({
      template: "brief-" + i,
      text:
        "Рауль · " +
        cue +
        (active ? " «" + active.title + "»" : "") +
        ". " +
        line,
    })),
  );
  return [...posts, ...rehearsals].map((p) => ({
    ...p,
    text: p.text + "\n" + home,
  }));
}
