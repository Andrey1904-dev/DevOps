import { Link } from "react-router-dom";
import guides from "../../../content/junior.json";
import { Proof, useProofs } from "./Proof";

const parts: Record<string, string> = {
  bash: "Bash", python: "Python", sql: "SQL", exam: "Отчёт по складам",
  compose: "Два сервиса", monitor: "Оповещение", network: "Сеть", infra: "Эксплуатация",
};
const path = (id: number) => "/labs?junior=" + id;

export function JuniorLinks({ after }: { after: string }) {
  const { data } = useProofs();
  const items = guides.filter(g => g.after === after);
  if (!items.length) return null;
  return <>
    <h4>Практика Junior</h4>
    <ul>{items.map(g => <li key={g.id}>
      <Link to={path(g.id)}>{g.id} · {g.title}</Link> — {g.where}
      {g.parts.length ? data && <> · квитанции {g.parts.filter(p =>
        data.some(r => r.id === "proof:jr-" + p && String(r.value).startsWith("ok:"))
      ).length} из {g.parts.length}</> : " · с наставником"}
    </li>)}</ul>
  </>;
}

export function JuniorGuide({ guide, part }: { guide: typeof guides[number]; part: string | null }) {
  const selected = part && guide.parts.includes(part) ? part : guide.parts[0];
  const next = guides[guides.indexOf(guide) + 1];
  return <article className="reading panel junior-guide">
    <Link to={"/workshop#block-" + guide.after}>Вернуться в свой блок</Link>
    <h1>{guide.id} · {guide.title}</h1>
    <strong>{guide.where}</strong>
    <p>{guide.start}</p>
    <h2>Как открыть условие</h2>
    <p>Используй подготовленную полную Academy для Mac. В Терминале открой её папку и запусти сайт. Если он уже работает, сразу переходи по адресу ниже. Если Academy установлена в другой папке, укажи её путь в первой строке.</p>
    <pre>{"cd ~/Projects/devops-academy-junior\nbash scripts/junior.sh web"}</pre>
    <p>Оставь терминал открытым. Скопируй этот адрес в новую вкладку на Маке. Команды задания выполняй во втором терминале из той же папки.</p>
    <code>http://127.0.0.1:4173/workshop#junior-{guide.id}</code>
    {guide.id===9 && <p>Для проекта открой в локальном практикуме «Финал и портфель». Если в новом терминале нет команды node, подключи инструменты этой установки из корня Academy.</p>}
    {guide.id===9 && <pre>export PATH="$(git rev-parse --path-format=absolute --git-common-dir)/local/bin:$HOME/.docker/bin:$PATH"</pre>}
    <p>Проверь номер задания. Если раздела нет, нужна полная локальная версия с девятью заданиями. Корневое приложение из публичного main содержит другой набор уроков.</p>
    <h2>Что принести на проверку</h2>
    <p>{guide.evidence}</p>
    {selected ? <>
      <p>Запусти Docker Desktop. До выполнения получи код для выбранной части. Сохрани эту вкладку Pages. Каждый код и каждая квитанция относятся только к одной проверке.</p>
      {guide.parts.length > 1 && <nav aria-label="Части задания">{guide.parts.map(p =>
        <Link key={p} aria-current={p === selected ? "page" : undefined} to={path(guide.id) + "&part=" + p}>{parts[p]}</Link>
      )}</nav>}
      <Proof key={selected} junior={{ task: "jr-" + selected, label: parts[selected] }}/>
    </> : <p>Вернись на Pages к этим критериям и обсуди результат с наставником. Здесь нет автоматической квитанции за самостоятельность. Оставь исходные материалы на Маке.</p>}
    {guide.id === 9 && <>
      <p><Link to="/labs?task=portfolio">Получить код или вернуть квитанцию за выпуск и откат</Link></p>
      <p><Link to="/labs#final-proof">К защите и записи решения наставника</Link></p>
    </>}
    {next && <p><Link to={path(next.id)}>Далее в практике · {next.title}</Link></p>}
    <Link to={"/workshop#block-" + guide.after}>К заданиям блока</Link>
  </article>;
}
