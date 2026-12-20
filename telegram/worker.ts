import type postgres from "postgres";
import { type Api } from "./api.ts";
import {
  adjust,
  candidates,
  digest,
  due,
  home,
  keyboard,
  local,
  menu,
  progress,
  review,
  settings,
  type Link,
} from "./messages.ts";

type DB = postgres.Sql;
type Tx = postgres.TransactionSql;
type Update = {
  update_id: number;
  message?: {
    date: number;
    chat: { id: number; type: string };
    from?: { id: number; is_bot: boolean };
    text?: string;
  };
};
const send = (api: Api, chat: string, text: string) =>
  api("sendMessage", {
    chat_id: chat,
    text,
    reply_markup: keyboard,
    protect_content: true,
    link_preview_options: { is_disabled: true },
  });
const load = async (tx: Tx, chat: string) => {
  const [row] = await tx<
    Link[]
  >`select l.*,to_jsonb(l.study_days) as days,nexus_chat.steps(l.chat) as steps
   from nexus_chat.links l where l.chat=${chat} for update`;
  return row
    ? { ...row, study_days: (row as Link & { days: string[] }).days }
    : undefined;
};
async function reply(tx: Tx, chat: string, text: string) {
  if (/^\/start [0-9a-f]{32}$/.test(text)) {
    const rows =
      await tx`update nexus_chat.links set chat=${chat},code_hash=null,expires=null
    where code_hash=${digest(text.slice(7))} and expires>clock_timestamp() and chat is null
    and not exists(select 1 from nexus_chat.links where chat=${chat}) returning chat`;
    return rows.length
      ? "Привязка подтверждена. Рассылка выключена. Выбери «Настроить уведомления», чтобы включить её."
      : "Код недействителен или этот чат уже привязан. Получи новый код в профиле Academy.";
  }
  const l = await load(tx, chat);
  if (!l)
    return (
      "Войди в Academy и в «Профиль» → «Telegram» получи одноразовую команду. Никому её не пересылай.\n" +
      home
    );
  if (text === "/unlink") {
    await tx`delete from nexus_chat.links where chat=${chat}`;
    return "Привязка удалена. Автоматические сообщения отключены.";
  }
  if (text === menu[0] || text === "/continue")
    return (
      "Открой свой профиль Academy. На новом устройстве выбери «Из аккаунта» и подтверди перенос.\n" +
      home
    );
  if (text === menu[1] || text === "/progress") return progress(l);
  if (text === menu[2] || text === "/review") {
    const task = review(l, l.review_index);
    if (!task)
      return (
        "Повторение откроется после первого мини-экзамена и сохранения в аккаунт.\n" +
        home
      );
    await tx`update nexus_chat.links set review_index=review_index+1 where chat=${chat}`;
    return task.text;
  }
  const next = adjust(l, text);
  if (next) {
    await tx`update nexus_chat.links set enabled=${next.enabled},paused=${next.paused},resume_note=${next.resume_note},
 zone=${next.zone},at_time=${next.at_time},weekdays=${next.weekdays} where chat=${chat}`;
    return settings(next);
  }
  if (text === menu[3] || text === "/settings") return settings(l);
  return text === "/start"
    ? "NEXUS · Выбери действие в меню."
    : "Не удалось применить команду. Проверь время, зону и дни.\n" +
        settings(l);
}
export async function receive(sql: DB, api: Api, u: Update) {
  if (!Number.isSafeInteger(u.update_id))
    throw Error("Некорректное обновление");
  const answer = await sql.begin(async (tx) => {
    // Telegram confirms getUpdates by offset. Commit it with the state change, before network I/O.
    const [claimed] =
      await tx`update nexus_chat.runtime set cursor_id=${u.update_id + 1} where cursor_id<=${u.update_id} returning singleton`;
    const m = u.message;
    if (
      !claimed ||
      !m?.text ||
      m.chat.type !== "private" ||
      !Number.isSafeInteger(m.chat.id) ||
      m.chat.id <= 0 ||
      m.from?.id !== m.chat.id ||
      m.from.is_bot ||
      !Number.isFinite(m.date) ||
      (Math.abs(Date.now() / 1000 - m.date) > 300 &&
        !["/pause", "/off", "/unlink"].includes(m.text.trim()))
    )
      return null;
    const chat = String(m.chat.id);
    return { chat, text: await reply(tx, chat, m.text.trim()) };
  });
  if (answer) await send(api, answer.chat, answer.text);
}
export async function poll(sql: DB, api: Api, username: string) {
  const [state] =
    await sql`update nexus_chat.runtime set username=${username},polled=now() returning cursor_id`;
  const items = (await api("getUpdates", {
    offset: Number(state.cursor_id),
    allowed_updates: ["message"],
    timeout: 14,
    limit: 40,
  })) as Update[];
  for (const item of items) await receive(sql, api, item);
  // Drain a backlog of commands (including revocations) before scheduling.
  return items.length < 40;
}

export async function deliver(
  sql: DB,
  api: Api,
  chat: string,
  now = new Date(),
) {
  const reservation = await sql.begin(async (tx) => {
    const link = await load(tx, chat);
    if (!link || !due(link, now)) return null;
    const account = digest(link.owner_id),
      recipient = digest(chat);
    const { day } = local(now, link.zone);
    const recent = await tx<
      { template: string; fingerprint: Buffer; reserved: Date; day: string }[]
    >`
 select template,fingerprint,reserved,local_day::text as day from nexus_chat.sent
 where (account_key=${account} or recipient_key=${recipient}) and reserved>=${now}::timestamptz-interval '14 days'`;
    // Re-check all recent sends in the current zone as well as their original date.
    if (
      recent.some(
        (s) => s.day === day || local(s.reserved, link.zone).day === day,
      )
    )
      return null;
    const post = candidates(link, now).find(
      (p) =>
        !recent.some(
          (r) =>
            r.template === p.template || r.fingerprint.equals(digest(p.text)),
        ),
    );
    if (!post) return null;
    const [claim] =
      await tx`insert into nexus_chat.sent(account_key,recipient_key,local_day,reserved,fingerprint,template)
 values(${account},${recipient},${day},${now},${digest(post.text)},${post.template}) on conflict do nothing returning template`;
    return claim ? { post, owner: link.owner_id } : null;
  });
  if (!reservation) return false;
  // Hold the row until the short API call ends. Revocation before this lock cancels dispatch.
  // An uncertain send result consumes this day's slot, never retry it.
  return sql.begin(async (tx) => {
    const l = await load(tx, chat);
    if (!l || l.owner_id !== reservation.owner || !due(l, now)) return false;
    await send(api, chat, reservation.post.text);
    if (reservation.post.template === "return")
      await tx`update nexus_chat.links set resume_note=false where chat=${chat}`;
    return true;
  });
}
export async function tick(sql: DB, api: Api, now = new Date()) {
  await sql`delete from nexus_chat.links where chat is null and expires<now()`;
  await sql`delete from nexus_chat.sent where reserved<${now}::timestamptz-interval '15 days'`;
  const rows =
    await sql`select chat,zone,at_time from nexus_chat.links where enabled and not paused`;
  for (const row of rows) {
    if (local(now, row.zone).time !== row.at_time) continue;
    try {
      await deliver(sql, api, row.chat, now);
    } catch {
      console.error("Отправка не подтверждена. Повтора в этом слоте не будет.");
    }
  }
}
