import {TelegramLink} from "./TelegramLink";
import { useRef, useState, useEffect } from "react";
import { account, cloud, loginEmail, logout } from "./session";
import { db, guestDb } from "./storage";
import { remote, restore, snapshot, upload, type Snapshot } from "./progress";
import { accept, legacyReceipt } from "./receipts";
import names from "../../../content/lab-names.json";
import "./account.css";
type View = "Войти" | "Регистрация" | "Профиль";
export function Account() {
  const resume = location.pathname==="/DevOps/" && new URLSearchParams(location.search).get("resume")==="1";
  const [dialogOpen,show]=useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<View>("Войти");
  const [busy, block] = useState(false);
  const [message, tell] = useState("");
  const [source, preview] = useState<{ guest: boolean; s: Snapshot } | null>(
    null,
  );
  const [task, choose] = useState("");
  const [navigation, move] = useState(false);
  useEffect(() => {
    if (message)
      ref.current
        ?.querySelector("[role=status]")
        ?.scrollIntoView({ block: "nearest" });
  }, [message]);
  function reset() {
    ref.current?.querySelectorAll("form").forEach((form) => form.reset());
    preview(null);
    choose("");
    move(false);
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
    location.replace(resume?"/DevOps/?resume=1":"/DevOps/");
  }
  async function load(guest: boolean) {
    reset();
    const s = guest ? await snapshot(guestDb) : (await remote())?.snapshot;
    if (!s) {
      tell("Сохранений в аккаунте пока нет.");
      return;
    }
    preview({ guest, s });
    for (const id of Object.keys(s.receipts))
      if (!(await db.settings.get("proof:" + id))) {
        choose(id);
        break;
      }
  }
  useEffect(()=>{if(resume&&!account)open("Войти")},[resume]);
  const offline = "Проверь сеть и доступ к профилю. Местный прогресс сохранён.";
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
        className="academy-login"
        ref={ref}
        aria-labelledby="account-title"
        onClose={()=>{reset();show(false)}}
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
        {resume&&!account&&<p>Войди в профиль Academy, чтобы продолжить. На новом устройстве восстанови шаги через «Профиль» → «Из аккаунта».</p>}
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
            <p>
              В этой вкладке открыт твой профиль. Сохраняй изменения перед
              переходом на другое устройство. После входа там выбери «Из
              аккаунта».
            </p>
            <p>
              Переносятся шаги, мини-тесты, история переходов, закладка и
              новые подписанные квитанции. Заметки, защита и прежние отметки без
              квитанций остаются на устройстве.
            </p>
            <fieldset disabled={busy}>
              <button onClick={() => void run(() => load(false), offline)}>
                Из аккаунта
              </button>
              <button onClick={() => void run(() => load(true), offline)}>
                Из гостевого профиля
              </button>
              <button
                className="primary"
                onClick={() =>
                  void run(async () => {
                    reset();
                    await upload();
                    tell("Прогресс сохранён в аккаунте.");
                  }, "Не удалось сохранить. Проверь подключение и загрузи актуальную версию перед повтором.")
                }
              >
                Сохранить в аккаунт
              </button>
              <small>
                Сохранение объединит зачёты и выберет место продолжения
                этого устройства.
              </small>
              {source && (
                <section>
                  <h3>
                    {source.guest
                      ? "Гость на этом устройстве"
                      : "Копия аккаунта"}{" "}
                    → {account.name}
                  </h3>
                  <p>
                    Сдано мини-экзаменов{" "}
                    {
                      Object.values(source.s.steps).filter((n) => n === 4)
                        .length
                    }
                    /42. Заданий на понимание {source.s.quizzes.length}.
                    Квитанций {Object.keys(source.s.receipts).length}.
                  </p>
                  {source.guest && (
                    <p>
                      Переноси только свои результаты. Гостевой профиль
                      останется на этом устройстве.
                    </p>
                  )}
                  <label>
                    <input
                      type="checkbox"
                      checked={navigation}
                      onChange={(e) => move(e.target.checked)}
                    />{" "}
                    Взять из копии место продолжения и закладку
                  </label>
                  <button
                    onClick={() =>
                      void run(async () => {
                        await restore(source.s, navigation);
                        location.reload();
                      }, offline)
                    }
                  >
                    Объединить учебные шаги
                  </button>
                  <small>
                    Сохраняется самый дальний шаг каждой темы. Квитанции
                    подтверждаются отдельно.
                  </small>
                  {source.guest && (
                    <details>
                      <summary>
                        Перенести прежний зачёт по исходной квитанции
                      </summary>
                      <p>
                        Понадобятся сохранённый файл из терминала и его
                        отпечаток. Файл должен совпасть с прежним зачётом гостя.
                        После переноса сохрани профиль в аккаунт.
                      </p>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const form = e.currentTarget;
                          const file = (
                            form.elements.namedItem(
                              "original",
                            ) as HTMLInputElement
                          ).files?.[0];
                          const pin = (
                            form.elements.namedItem(
                              "originalPin",
                            ) as HTMLInputElement
                          ).value;
                          form.reset();
                          if (file)
                            void run(async () => {
                              await legacyReceipt(file, pin);
                              location.reload();
                            }, "Файл, отпечаток и гостевой зачёт не совпали либо попытка уже существует.");
                        }}
                      >
                        <label>
                          Отпечаток прежнего зачёта
                          <input
                            name="originalPin"
                            autoComplete="off"
                            required
                            pattern="[0-9a-f]{20}"
                          />
                        </label>
                        <label>
                          Исходная квитанция
                          <input
                            name="original"
                            type="file"
                            accept=".json"
                            required
                          />
                        </label>
                        <button>Сверить и перенести зачёт</button>
                      </form>
                    </details>
                  )}
                  {task && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const input = e.currentTarget.elements.namedItem(
                          "pin",
                        ) as HTMLInputElement;
                        const pin = input.value;
                        input.value = "";
                        void run(async () => {
                          await accept(
                            task,
                            source.s.receipts[task],
                            pin,
                            null,
                          );
                          location.reload();
                        }, "Проверь отпечаток. Повторный зачёт или замена активной попытки невозможны.");
                      }}
                    >
                      <label>
                        Квитанция
                        <select
                          value={task}
                          onChange={(e) => choose(e.target.value)}
                        >
                          {Object.keys(source.s.receipts).map((id) => (
                            <option key={id} value={id}>
                              {(names as Record<string, string>)[id] ?? id}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Сохранённый отпечаток из терминала
                        <input
                          name="pin"
                          autoComplete="off"
                          required
                          pattern="[0-9a-f]{20}"
                        />
                      </label>
                      <button>Проверить подпись и принять</button>
                    </form>
                  )}
                </section>
              )}
              {dialogOpen&&<TelegramLink/>}
              <button onClick={() => void logout()}>Выйти</button>
            </fieldset>
          </>
        )}
        <p role="status">{busy ? "Подожди…" : message}</p>
      </dialog>
    </>
  );
}
