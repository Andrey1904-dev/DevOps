import { useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { exportData, importData } from "./storage";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const client = url && key ? createClient(url, key) : null;
export default function CloudBackup() {
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function act(action: "login" | "save" | "restore" | "logout") {
    if (!client || busy) return;
    setBusy(true);
    try {
      if (action === "login") {
        const { error } = await client.auth.signInWithPassword({
          email,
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
        const {
          data: { user },
          error,
        } = await client.auth.getUser();
        if (error || !user) throw new Error("Войди в свой аккаунт");
        const table = client.from("academy_backups");
        if (action === "save") {
          const { error } = await table.upsert({
            user_id: user.id,
            snapshot: await exportData(),
            saved_at: new Date().toISOString(),
          });
          if (error) throw error;
          setMessage("Копия сохранена");
        } else {
          const { data, error } = await table
            .select("snapshot")
            .eq("user_id", user.id)
            .single();
          if (error) throw error;
          await importData(data.snapshot);
          await qc.invalidateQueries();
          setMessage("Копия объединена с локальным прогрессом");
        }
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Операция не выполнена");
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
            Почта аккаунта
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Пароль
            <input
              type="password"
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
      <p aria-live="polite">{message}</p>
    </section>
  );
}
