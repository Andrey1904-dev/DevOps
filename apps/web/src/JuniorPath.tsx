import { Link } from "react-router-dom";
import skills from "../../../content/junior-skills.json";
import labNames from "../../../browser-release/content/lab-names.json";
import lessons from "../../../browser-release/content/lessons/index.json";

export function JuniorPath({
  passed,
  pages = false,
}: {
  passed: string[];
  pages?: boolean;
}) {
  const rows = skills.map((item) => {
    const lesson = lessons.find((l) => l.id === item.lesson)!;
    const lab = item.lab as keyof typeof labNames;
    return { ...item, lesson, lab, name: labNames[lab] };
  });
  const missing = rows.filter((r) => !passed.includes(r.lesson.id));
  return (
    <section className="reading panel">
      <h2>Первые шаги к первой работе</h2>
      <p>
        Цель — Junior DevOps. Начни с общего фундамента младшего
        Linux-администратора.
      </p>
      <ol>
        <li>
          <Link to="/workshop/fact">Описать сбой без догадок</Link>. Пройди
          четыре этапа, затем продолжай по{" "}
          <Link to="/workshop">маршруту NEXUS</Link> до Linux.
        </li>
        <li>
          Выполни задания 1–4 и{" "}
          <Link to="/labs?task=linux-final-exam">экзамен Linux</Link>. Затем
          переходи к сети,{" "}
          <Link to="/labs?task=site-recovery">восстановлению сайта</Link> и{" "}
          <Link to="/labs?task=network-final-exam">сетевому экзамену</Link>.
        </li>
        <li>
          После сети переходи к Git, Bash и Python. Добавь API и SQL из
          маршрута, пройди{" "}
          <Link to="/labs?task=automation-exam">экзамен автоматизации</Link>.
          Заверши блок контейнерами, сборкой, Ansible и откатом.
        </li>
      </ol>
      <p>
        Без подтверждения практики в этом профиле — {missing.length} из{" "}
        {rows.length}. Это перечень недостающих доказательств, а не оценка
        знаний.
      </p>
      <p>
        В каждой строке есть урок и задание в Docker. Мини-экзамен без подсказок
        проверяет указанный разбор на учебных данных. Самостоятельность
        выполнения всей работы в Linux обсуждается на защите.
      </p>
      {!pages && (
        <p>
          Полный маршрут и мини-экзамены открываются на Pages. Прогресс хранится
          раздельно.
        </p>
      )}
      {rows.map((r, i) => (
        <details key={r.lesson.id} style={{ paddingBlock: 10 }}>
          <summary style={{ cursor: "pointer" }}>
            {i + 1}. {r.skill} ·{" "}
            {passed.includes(r.lesson.id)
              ? "Практика зачтена"
              : "нужна практика"}
          </summary>
          <p>
            Урок · <Link to={"/lesson/" + r.lesson.id}>{r.lesson.title}</Link>
          </p>
          <p>
            Практика · <Link to={"/labs?task=" + r.lab}>{r.name}</Link>
          </p>
          <p>{r.check}</p>
          <p>
            Есть самостоятельная проверка ·{" "}
            {pages ? (
              <Link to={"/workshop/" + r.topic}>{r.exam}</Link>
            ) : (
              <a
                href={
                  "https://andrey1904-dev.github.io/DevOps/workshop/" +
                  r.topic +
                  "/"
                }
              >
                {r.exam} на Pages
              </a>
            )}
          </p>
        </details>
      ))}
      <p>
        Отдельно на Ubuntu VM предстоит проверить загрузку, службы systemd и
        диски. Контейнерные задания этого не подтверждают.
      </p>
      <h3>Свой кейс NEXUS</h3>
      <p>
        В{" "}
        <Link to={pages ? "/labs#final-proof" : "/workshop#final-proof"}>
          финале
        </Link>{" "}
        реши незнакомый инцидент. В README опиши влияние на пользователя,
        доказательства причины, своё изменение и риск. Приложи обезличенные
        записи до и после, результат сборки, выпуска и возврата исходной версии.
        Укажи, что это учебный стенд.
      </p>
      <h3>Пробное собеседование</h3>
      <p>
        Попробуй, когда сможешь без подсказок показать диагностику Linux и сети,
        восстановление и откат своего проекта. Покажи наставнику доказательства
        и ответь вслух.
      </p>
      <ul>
        {rows
          .filter((r) => r.question)
          .map((r) => (
            <li key={r.lab}>
              <Link to={"/labs?task=" + r.lab}>{r.name}</Link> · {r.question}
            </li>
          ))}
      </ul>
    </section>
  );
}
