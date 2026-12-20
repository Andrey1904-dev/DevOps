import { useNavigate } from "react-router-dom";
import { TelegramLink } from "./TelegramLink";
import { useRef, useState, useEffect } from "react";
import { account, cloud, loginEmail, logout } from "./session";
import { useProgress } from "./PortShift";
import { useSyncStatus, sync } from "./progress";
import { useSteps } from "./ServiceRoute";
import topics from "../../../content/service-route.json";
import "./account.css";
type View = "Войти" | "Регистрация" | "Профиль";
export function Account() {
  const resume =
    location.pathname === "/DevOps/" &&
    new URLSearchParams(location.search).get("resume") === "1";
  const [dialogOpen, show] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<View>("Войти");
  const [busy, block] = useState(false);
  const [message, tell] = useState("");
  const status = useSyncStatus();
  useEffect(() => {
    if (message)
      ref.current
        ?.querySelector("[role=status]")
        ?.scrollIntoView({ block: "nearest" });
  }, [message]);
  function reset() {
    ref.current?.querySelectorAll("form").forEach((form) => form.reset());
    tell("");
  }
  function open(v: View) {
    reset();
    setView(v);
    show(true);
    ref.current?.showModal();
  }
  async function run(work: () => Promise<void>, failure: string) {
    if (busy) return;
    block(true);
    tell("");
    try {
      await work();
    } catch {
      tell(failure);
    } finally {
      block(false);
    }
  }
  async function sign(form: HTMLFormElement) {
    const login = (form.elements.namedItem("login") as HTMLInputElement).value;
    const password = (form.elements.namedItem("password") as HTMLInputElement)
      .value;
    const email = loginEmail(login);
    if (!cloud) throw Error();
    if ([...password].length < 6) {
      tell("Нужно минимум шесть символов.");
      return;
    }
    const { error, data } =
      view === "Войти"
        ? await cloud.auth.signInWithPassword({ email, password })
        : await cloud.auth.signUp({ email, password });
    form.reset();
    if (error) {
      if (error.code === "user_already_exists")
        tell("Этот логин занят. Войди или выбери другой.");
      else if (error.status === 429) tell("Много попыток. Попробуй позже.");
      else if (view === "Войти")
        tell("Не удалось войти. Проверь логин, пароль и сеть.");
      else
        tell("Регистрация не удалась. Проверь сеть или выбери другой логин.");
      return;
    }
    if (!data.session) {
      tell("Мгновенный вход пока недоступен. Почтового ящика у логина нет.");
      return;
    }
    location.replace(resume ? "/DevOps/?resume=1" : "/DevOps/");
  }
  useEffect(() => {
    if (resume && !account) open("Войти");
  }, [resume]);

  return (
    <>
      <span className="account-actions">
        {account ? (
          <button onClick={() => open("Профиль")}>Профиль</button>
        ) : (
          <>
            <button onClick={() => open("Войти")}>Войти</button>
            <button onClick={() => open("Регистрация")}>Регистрация</button>
          </>
        )}
      </span>
      <dialog
        className={account ? "academy-login dashboard" : "academy-login"}
        ref={ref}
        aria-labelledby="account-title"
        onClose={() => {
          reset();
          show(false);
        }}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <button
          type="button"
          className="close"
          disabled={busy}
          onClick={() => ref.current?.close()}
          aria-label="Закрыть"
        >
          ×
        </button>
        <h2 id="account-title">{account ? account.name : view}</h2>
        {resume && !account && (
          <p>
            Войди в профиль Academy, чтобы продолжить. Шаги загрузятся
            автоматически.
          </p>
        )}
        {!account ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = e.currentTarget;
              void run(() => sign(f), "Проверь логин и подключение к сети.");
            }}
          >
            <label>
              Логин
              <input
                name="login"
                autoCapitalize="none"
                autoComplete="username"
                required
                pattern=" *[A-Za-z0-9][A-Za-z0-9_]{2,31} *"
                aria-describedby="login-rule"
              />
            </label>
            <small id="login-rule">
              От 3 до 32 символов. Латинские буквы и цифры, со второго символа
              можно использовать _. Регистр не важен.
            </small>
            <label>
              Пароль
              <input
                name="password"
                autoComplete={
                  view === "Войти" ? "current-password" : "new-password"
                }
                type="password"
                minLength={6}
                required
              />
            </label>
            <small>
              Минимум 6 символов. Сохрани пароль у себя. Восстановления по почте
              нет.
            </small>
            <button className="primary" disabled={busy}>
              {view === "Войти" ? "Войти" : "Создать аккаунт"}
            </button>
            <p>
              Вход действует в этой вкладке. На общем устройстве выйди после
              занятия. Гостевой прогресс останется отдельно.
            </p>
          </form>
        ) : (
          <>
            {dialogOpen && <Stats />}
            <div className="sync-status" role="status">
              {status}
            </div>
            {dialogOpen && <TelegramLink />}
            <footer>
              <small>
                Заметки и защита остаются на устройстве. Для зачёта лаборатории
                на другом устройстве нужен её отпечаток.
              </small>
              <button
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await Promise.race([
                      sync(),
                      new Promise((r) => setTimeout(r, 2000)),
                    ]);
                    await logout();
                  }, "Не удалось выйти")
                }
              >
                Выйти
              </button>
            </footer>
          </>
        )}
        <p role="status">{busy ? "Подожди…" : message}</p>
      </dialog>
    </>
  );
}
function Stats() {
  const navigate = useNavigate();
  const { p, error } = useProgress();
  const steps = useSteps();
  if (error || steps.error)
    return <p>Не удалось прочитать прогресс устройства.</p>;
  if (!p || !steps.data) return <p>Читаем прогресс…</p>;
  const topic = topics[steps.data.pending[0]];
  return (
    <>
      <div className="profile-now">
        <div>
          <small>
            Глава {p.current.number} · {p.current.title}
          </small>
          <h3>
            {topic?.title ??
              (p.level === 7 ? "Кампания завершена" : "Практика и защита")}
          </h3>
        </div>
        <button
          className="primary"
          onClick={(e) => {
            e.currentTarget.closest("dialog")?.close();
            navigate("/?resume=1");
          }}
        >
          Продолжить
        </button>
      </div>
      <div className="counters">
        {[
          ["Мини-экзамены", p.done.size, 42],
          ["Лаборатории", p.labs.size, 20],
          ["Главы", p.level, 7],
        ].map(([label, count, total]) => (
          <div key={label}>
            <strong>
              {count}
              <span>/{total}</span>
            </strong>
            {label}
          </div>
        ))}
      </div>
    </>
  );
}
