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
    <p>В <Link to="/labs">публичной Academy</Link> доступны 20 лабораторий. В ней нет scripts/junior.sh и labs/junior. Условия и критерии можно читать здесь. Если нет отдельной полной установки, оставь её проверки открытыми и продолжай миссии.</p>
    {guide.id===1&&<p>Для этой работы нужна отдельная учебная VM с Ubuntu, systemd и разрешённым входом по SSH. WSL2 и контейнер не заменят проверку загрузки гостевой системы.</p>}
    <details><summary>У меня есть отдельная полная Academy с scripts/junior.sh</summary>
    <p>В Bash из корня этой установки запусти сайт. Сохрани окно открытым и перейди по адресу ниже. В публичной копии этот раздел отсутствует.</p>
    <pre>bash scripts/junior.sh web</pre>
    <code>http://127.0.0.1:4173/workshop#junior-{guide.id}</code>
    </details>
    <h2>Что принести на проверку</h2>
    <p>{guide.evidence}</p>
    {selected ? <>
      <p>Если полная установка доступна, запусти Docker Desktop. До выполнения получи код для выбранной части. Сохрани эту вкладку Pages. Каждый код и каждая квитанция относятся только к одной проверке.</p>
      {guide.parts.length > 1 && <nav aria-label="Части задания">{guide.parts.map(p =>
        <Link key={p} aria-current={p === selected ? "page" : undefined} to={path(guide.id) + "&part=" + p}>{parts[p]}</Link>
      )}</nav>}
      <Proof key={selected} junior={{ task: "jr-" + selected, label: parts[selected] }}/>
    </> : <p>Вернись на Pages к этим критериям и обсуди результат с наставником. Здесь нет автоматической квитанции за самостоятельность. Оставь исходные материалы на своём компьютере.</p>}
    {guide.id === 9 && <>
      <p><Link to="/labs?task=portfolio">Получить код или вернуть квитанцию за выпуск и откат</Link></p>
      <p><Link to="/labs#final-proof">К защите и записи решения наставника</Link></p>
    </>}
    {next && <p><Link to={path(next.id)}>Далее в практике · {next.title}</Link></p>}
    <Link to={"/workshop#block-" + guide.after}>К заданиям блока</Link>
  </article>;
}
