import postgres from "postgres";
import { setTimeout as wait } from "node:timers/promises";
import { identity, keychain, telegram } from "./api.ts";
import { poll, tick } from "./worker.ts";

async function start() {
  if (
    process.argv[2] !== "--live" ||
    process.env.NEXUS_DELIVERY !== "approved"
  ) {
    console.log("NEXUS · реальная доставка выключена.");
    return;
  }
  const api = telegram();
  const bot = await identity(api);
  if (bot.webhook || bot.username !== "PwaDevOps_Bot") throw Error();
  const dbUrl = new URL(keychain("database"));
  if (
    !["postgres:", "postgresql:"].includes(dbUrl.protocol) ||
    dbUrl.search ||
    dbUrl.hash ||
    dbUrl.pathname !== "/postgres" ||
    !(
      dbUrl.hostname === "db.diepjfzehaxqrklormgw.supabase.co" ||
      (dbUrl.hostname.endsWith(".pooler.supabase.com") &&
        dbUrl.username === "nexus_worker.diepjfzehaxqrklormgw")
    ) ||
    !/^nexus_worker(\.diepjfzehaxqrklormgw)?$/.test(dbUrl.username)
  )
    throw Error();
  const sql = postgres(dbUrl.toString(), {
    ssl: { rejectUnauthorized: true },
    max: 2,
    connect_timeout: 8,
    onnotice: () => {},
  });
  try {
    const [role] = await sql`select current_user as name`;
    if (role.name !== "nexus_worker") throw Error();
    while (true) {
      try {
        if (await poll(sql, api, bot.username)) await tick(sql, api);
      } catch {
        console.error("Проверка NEXUS не завершена. Пауза 30 секунд.");
        await wait(30000);
      }
    }
  } finally {
    await sql.end();
  }
}
start().catch(() => {
  console.error(
    "Запуск отменён. Проверь роль сервера, имя бота и отсутствие webhook.",
  );
  process.exitCode = 1;
});
