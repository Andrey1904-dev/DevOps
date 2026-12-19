import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import rubric from "../../../content/defense.json";

const id = "note:nexus-defense-v1";
type Notes = {
  get(key: string): PromiseLike<{ value: unknown } | undefined>;
  put(row: { id: string; value: string }): PromiseLike<unknown>;
};
type Review = {
  date: string;
  feedback: string;
  marks: boolean[];
  safe: boolean;
  decision: string;
};
function valid(r: Review) {
  return (
    typeof r.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
    typeof r.feedback === "string" &&
    r.feedback.trim().length > 0 &&
    r.feedback.length <= 500 &&
    typeof r.safe === "boolean" &&
    Array.isArray(r.marks) &&
    r.marks.length === rubric.criteria.length &&
    r.marks.every((v) => typeof v === "boolean") &&
    (r.decision === "Доработка" ||
      (r.decision === "Зачёт" && r.safe && r.marks.every(Boolean)))
  );
}
export function hasDefense(value: unknown) {
  try {
    const record = JSON.parse(String(value)) as Review;
    return record?.decision === "Зачёт" && valid(record);
  } catch {
    return false;
  }
}
export function Defense({
  notes,
  pages = false,
  summary = false,
}: {
  notes: Notes;
  pages?: boolean;
  summary?: boolean;
}) {
  const client = useQueryClient();
  const { data, error, isPending } = useQuery({
    queryKey: [id],
    retry: false,
    queryFn: async () => {
      const row = await notes.get(id);
      if (!row) return null;
      const review = JSON.parse(String(row.value)) as Review;
      if (!review || !valid(review)) throw Error();
      return review;
    },
  });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(form: HTMLFormElement) {
    const fields = new FormData(form);
    const now = new Date();
    const review: Review = {
      date: new Date(now.getTime() - now.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10),
      feedback: String(fields.get("feedback") ?? "").trim(),
      marks: rubric.criteria.map((_, i) => fields.has("mark" + i)),
      safe: fields.has("safe"),
      decision: String(fields.get("decision")),
    };
    if (!valid(review)) {
      setMessage(
        "Добавь отзыв. Для зачёта нужны все шесть критериев и отсутствие критических ошибок.",
      );
      return;
    }
    setBusy(true);
    try {
      await notes.put({ id, value: JSON.stringify(review) });
      client.setQueryData([id], review);
      setMessage("Решение наставника записано.");
    } catch {
      setMessage("Не удалось записать оценку. Проверь доступ к хранилищу.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section style={{ overflowWrap: "anywhere" }}>
      {!summary && (
        <>
          <h3>Что подготовить к защите</h3>
          <ol>
            {rubric.submission.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </>
      )}
      <h3>Устная защита</h3>
      <p>
        Квитанция подтверждает технический результат. Решение о защите принимает
        наставник.
      </p>
      {error ? (
        <p role="alert">Запись защиты недоступна. Проверь резервную копию.</p>
      ) : isPending ? (
        <p>Читаем заметку…</p>
      ) : (
        <>
          <p>
            <strong>{data?.decision ?? "Ещё не оценено"}</strong>
            {data && (
              <>
                {" "}
                · <time dateTime={data.date}>{data.date}</time>
                <br />
                {data.feedback}
              </>
            )}
          </p>
          {!summary && (
            <details>
              <summary style={{ cursor: "pointer" }}>
                Наставнику · критерии и запись решения
              </summary>
              <p>
                Отметь только то, что ученик продемонстрировал. Зачёт требует
                всех шести пунктов. Если хотя бы один не выполнен, выбери
                «Доработка» и укажи, что показать повторно.
              </p>
              <form
                key={JSON.stringify(data)}
                onSubmit={(e) => {
                  e.preventDefault();
                  void save(e.currentTarget);
                }}
                onChange={() => setMessage("")}
              >
                {rubric.criteria.map((item, i) => (
                  <label
                    key={item}
                    style={{ display: "block", marginBlock: 12 }}
                  >
                    <input
                      type="checkbox"
                      name={"mark" + i}
                      defaultChecked={data?.marks[i]}
                    />{" "}
                    {item}
                  </label>
                ))}
                <p>
                  <strong>Критические ошибки. </strong>
                  {rubric.critical}
                </p>
                <label>
                  <input
                    type="checkbox"
                    name="safe"
                    defaultChecked={data?.safe}
                  />{" "}
                  Критических ошибок нет
                </label>
                <fieldset>
                  <legend>Решение наставника</legend>
                  {["Зачёт", "Доработка"].map((value) => (
                    <label
                      key={value}
                      style={{ display: "block", marginBlock: 8 }}
                    >
                      <input
                        type="radio"
                        name="decision"
                        required
                        value={value}
                      />{" "}
                      {value}
                    </label>
                  ))}
                </fieldset>
                <label>
                  Краткий отзыв
                  <textarea
                    name="feedback"
                    rows={3}
                    style={{ width: "100%", display: "block" }}
                    required
                    maxLength={500}
                    defaultValue={data?.feedback}
                    placeholder="Что доказано и что проверить ещё раз"
                  />
                </label>
                <p>
                  Сохраняется последнее решение с сегодняшней датой.{" "}
                  {pages
                    ? "Заметка остаётся в этом браузере на Pages. Локальная Academy хранит свои записи отдельно."
                    : "Заметка входит в экспорт данных в настройках."}
                </p>
                <button
                  type="submit"
                  className="button secondary"
                  disabled={busy}
                >
                  Сохранить решение
                </button>
              </form>
              <p aria-live="polite">{message}</p>
            </details>
          )}
        </>
      )}
    </section>
  );
}
