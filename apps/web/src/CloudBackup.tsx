import { useState, useSyncExternalStore } from "react";
import {cloud as client, syncNow, subscribeStatus, backupStatus} from "./backupSync";
import { useQueryClient } from "@tanstack/react-query";
export default function CloudBackup() {
  const automatic = useSyncExternalStore(subscribeStatus,backupStatus);
  const qc = useQueryClient();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function act(action: "login" | "save" | "restore" | "logout") {
    if (!client || busy) return;
    setBusy(true);
    try {
      if (action === "login") {
        const { error } = await client.auth.signInWithPassword({
          email: login.trim().toLowerCase() + "@academy.invalid",
          password,
        });
        if (error) throw error;
        setPassword("");
        setMessage("Вход выполнен");
      } else if (action === "logout") {
        const { error } = await client.auth.signOut({ scope: "local" });
        if (error) throw error;
        setMessage("Выход выполнен");
      } else {
        await syncNow(action==="restore");
        await qc.invalidateQueries();
        setMessage(action==="restore" ? "Копия объединена с локальным прогрессом" : backupStatus());
      }
    } catch (e) {
      setMessage(
        action === "login"
          ? "Не удалось войти. Проверь логин, пароль и подключение."
          : e instanceof Error
            ? e.message
            : "Операция не выполнена",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel form-panel">
      <h2>Резервная копия в Supabase</h2>
      {client ? (
        <fieldset disabled={busy}>
          <label>
            Логин
            <input
              type="text"
              autoComplete="username"
              value={login}
              onChange={(e) => setLogin(e.target.value)}
            />
          </label>
          <label>
            Пароль
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button onClick={() => act("login")}>Войти</button>
          <button onClick={() => act("save")}>Сохранить копию</button>
          <button onClick={() => act("restore")}>Восстановить копию</button>
          <button onClick={() => act("logout")}>Выйти</button>
        </fieldset>
      ) : (
        <p>Облачное резервирование не настроено.</p>
      )}
      <p>{automatic}</p><p aria-live="polite">{message}</p>
    </section>
  );
}
