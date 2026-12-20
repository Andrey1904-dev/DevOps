import { identity, telegram } from "./api.ts";
try {
  const { username, webhook } = await identity(telegram());
  console.info(
    "Бот @" +
      username +
      ", webhook " +
      (webhook ? "установлен" : "отсутствует"),
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : "Нет соединения");
  process.exitCode = 1;
}
