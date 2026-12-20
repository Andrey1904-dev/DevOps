import { execFileSync } from "node:child_process";
export type Api = (
  method: "getMe" | "getWebhookInfo" | "getUpdates" | "sendMessage",
  params?: object,
) => Promise<unknown>;

export function keychain(service: string) {
  try {
    const value = execFileSync(
      "/usr/bin/security",
      [
        "find-generic-password",
        "-a",
        "nexus-worker",
        "-s",
        "devops.academy.nexus." + service,
        "-w",
      ],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 12000 },
    ).trim();
    if (value) return value;
  } catch {
    /* never expose stderr or arguments */
  }
  throw new Error("Связка ключей недоступна или запись отсутствует");
}
export function telegram(): Api {
  const token = keychain("telegram");
  if (!/^\d+:[A-Za-z0-9_-]{30,}$/.test(token))
    throw new Error("Неверный формат в Связке ключей");
  return async (method, params = {}) => {
    let status = 0;
    try {
      const response = await fetch(
        "https://api.telegram.org/bot" + token + "/" + method,
        {
          method: "POST",
          redirect: "error",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(params),
          signal: AbortSignal.timeout(method === "getUpdates" ? 24000 : 8000),
        },
      );
      status = response.status;
      const data = (await response.json()) as { ok: boolean; result: unknown };
      if (response.ok && data.ok) return data.result;
    } catch {
      /* fetch error details can contain a sensitive URL */
    }
    throw Error("Telegram API: " + (status || "нет ответа"));
  };
}
export async function identity(api: Api) {
  const me = (await api("getMe")) as { username: string; is_bot: boolean };
  if (!me.is_bot || !/^\w{5,32}$/.test(me.username))
    throw Error("Нет имени бота");
  const hook = (await api("getWebhookInfo")) as { url: string };
  return { username: me.username, webhook: hook.url !== "" };
}
