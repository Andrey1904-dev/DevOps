import {profileKey} from "../../../../packages/nexus-r1/profileKeys";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import work from "../../../content/junior-final.json";

type Task = (typeof work)[number];
const stages = ["Мини-тест", "Практика", "Самостоятельная работа"];
function shuffled(answers: string[]) {
  const values = answers.slice();
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

// Temporary navigation only. No contact with either progress store.
function TaskCard({ task, pages }: { task: Task; pages: boolean }) {
  const key = profileKey("junior-session-v1-" + task.id);
  const [step, setStep] = useState(() => {
    try {
      const value = sessionStorage.getItem(key);
      if (value && /^[0-2][AB]$/.test(value)) return value;
    } catch { /* Storage is optional. */ }
    return Math.random() < 0.5 ? "0A" : "0B";
  });
  const stage = Number(step[0]);
  const variant = step[1];
  const [answers, setAnswers] = useState(() => shuffled(task.answers));
  const [retry, setRetry] = useState(false);
  function move(next: number, version = variant) {
    const value = String(next) + version;
    setStep(value);
    setRetry(false);
    try { sessionStorage.setItem(key, value); } catch { /* Memory only. */ }
  }
  return <details data-task={task.id}>
    <summary>{task.group} · {task.title}</summary>
    <p><strong>{task.where}</strong></p>
    <p>{task.theory}</p>
    <p><Link to={"/lesson/" + task.lesson}>Повторить связанный урок</Link></p>
    <p role="status">{stages[stage]} · вариант {variant}</p>
    {stage === 0 ? <>
      <p>{task.question}</p>
      {answers.map(answer => <p key={answer}><button type="button" style={{whiteSpace:"normal",height:"auto",maxWidth:"100%"}}
        onClick={() => answer === task.answers[0] ? move(1) : setRetry(true)}>{answer}</button></p>)}
      <p role="alert">{retry ? "Попробуй ещё раз. " + task.why : ""}</p>
    </> : <>
      <p>Верно. {task.why}</p>
      <p>{pages
        ? <Link to={"/labs?junior=" + task.guide}>К подготовке · занятие {task.guide}</Link>
        : <a href={"#junior-" + task.guide}>К подготовке · занятие {task.guide}</a>}</p>
      <p>{task.practice}</p>
      <details>
        <summary>Подготовка попытки · {variant}</summary>
        {task.setup.includes("labs/junior/")&&<p>Только Bash в отдельной установке с labs/junior. В публичном main этот скрипт отсутствует.</p>}
        <pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{task.setup.replaceAll("ВАРИАНТ", variant)}</pre>
      </details>
      {stage === 1 ? <button type="button" onClick={() => move(2)}>Открыть новое условие</button>
        : <>
          <h3>Самостоятельно · {variant}</h3>
          <p>{task.cases[variant === "A" ? 0 : 1]}</p>
          <p>{task.proof}</p>
          <p>Документацией пользоваться можно. Запиши исходный симптом, два наблюдения, причину выбора действия и проверку результата. Покажи, как повторить и отменить изменение. Передай обезличенный README на разбор.</p>
        </>}
    </>}
    <p><button type="button" onClick={() => {
      setAnswers(shuffled(task.answers));
      move(0, variant === "A" ? "B" : "A");
    }}>Сбросить карточку и сменить вариант</button></p>
  </details>;
}

export function FinalAssignments({ pages = false }: { pages?: boolean }) {
  useEffect(()=>{
    const target=new URLSearchParams(location.search).get("work");
    if(!target||!work.some(t=>t.id===target))return;
    const element=document.querySelector<HTMLDetailsElement>('[data-task="'+target+'"]');
    if(element){
      element.open=true;
      const frame=requestAnimationFrame(()=>element.scrollIntoView());
      return ()=>cancelAnimationFrame(frame);
    }
  },[]);
  return <section id="junior-final" style={{overflowWrap:"anywhere"}}>
    <h2>После коротких заданий · выпускные работы Junior</h2>
    <p>Для Linux покажи вход по SSH, права пользователей, службу и журнал, сеть и восстановление глазами клиента. Для DevOps покажи чужой репозиторий с ревью и CI, диагностику, сборку Docker, выпуск через Compose, откат и защиту NEXUS.</p>
    <p>В браузере разбери пример и проверь понимание. Затем выполни подготовку и открой новое условие. Вкладка помнит этап после мини-теста. Сброс меняет вариант только здесь. Сначала останови стенд по инструкции. Работай с одним стендом за раз.</p>
    {pages && <p>В публичном main есть <Link to="/labs">20 лабораторий</Link>. Семь карточек со скриптами labs/junior требуют отдельной полной установки. Там команды подготовки выполняются в Bash из корня этой установки. Без неё можно пройти разбор, оставив проверку стенда открытой.</p>}
    <p>В работе с Ubuntu команды выполняй внутри отдельной учебной VM. Задание о хранилище разбирай в браузере. В остальных карточках подставь путь к своей работе вместо ФАЙЛ и идентификатор сборки вместо RUN_ID. Не передавай ключи, пароли и полные журналы.</p>
    <p>Вернись к условию и сверь доказательства с наставником. Здесь нет автоматического зачёта или XP. Вход в Ubuntu по SSH, настоящий учебный PR с независимым ревью и отдельный запуск учебного CI пока не подтверждены. Нужны штатный доступ к гостю и отдельное согласие на действия в GitHub.</p>
    {work.map(task => <TaskCard key={task.id} task={task} pages={pages}/>)}
    <p>{pages ? <Link to="/labs#final-proof">К защите NEXUS</Link> : <a href="#final-proof">К защите NEXUS</a>}</p>
  </section>;
}
