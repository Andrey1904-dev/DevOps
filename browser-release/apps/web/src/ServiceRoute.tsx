import {changed} from "./progress";
import {useNavigationType} from "react-router-dom";
import {study} from "./telegram";
import {account} from "./session";
import {useProgress} from "./PortShift";
import {story,labsFor,missions,readBookmark,bookmarkKey,type Progress} from "../../../../packages/nexus-r1/model";
import {profileKey} from "../../../../packages/nexus-r1/profileKeys";
import { JuniorLinks } from "./Junior";
import { trainingFiles, hasEvidence } from "./TrainingFiles";
import { useState, useEffect,useRef } from "react";
import { Link, Navigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import topics from "../../../content/service-route.json";
import blocks from "../../../content/first-job.json";
import lessons from "../../../content/lessons/index.json";
import { db } from "./storage";

import {labName, Practice, useProofs} from "./Proof";
const labels = ["Теория", "Мини-тест", "Практика", "Экзамен"];
const key = (id: string) => "workshop:v1:" + id;
type Topic = (typeof topics)[number];

export function TopicLink({ lesson }: { lesson: string }) {
  const related = topics.filter((t) => t.lesson === lesson);
  return related.map(topic => (
    <Link key={topic.id} className="button secondary" to={"/workshop/" + topic.id}>
      Четыре шага · {topic.title}
    </Link>
  ));
}

const trailKey = "workshop-trail:v1";
function trailOf(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((id) => topics.some((t) => t.id === id) || lessons.some(l => "lesson-" + l.id === id))
    : [];
}

export function useSteps() {
  return useQuery({
    queryKey: ["workshop"],
    queryFn: async () => {
      const [trail, ...saved] = await db.settings.bulkGet([
        trailKey,
        ...topics.map((t) => key(t.id)),
      ]);
      const steps = saved.map((row) =>
        typeof row?.value === "number" ? row.value : 0,
      );
      const visits = trailOf(trail?.value);
      const history = visits.map((id) =>
        topics.findIndex((t) => t.id === id),
      );
      const open = steps
        .map((step, i) => (step < 4 ? i : -1))
        .filter((i) => i >= 0);
      const pending = [
        ...new Set([...history.filter((i) => i >= 0 && steps[i] < 4 && (steps[i]>0||i===open[0])), ...open]),
      ];
      return { steps, pending, visits };
    },
  });
}

export function useVisit(id: string) {
  const navigation=useNavigationType();
  const client = useQueryClient();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if(account&&navigation!=="PUSH")return;
    try{localStorage.removeItem(profileKey("nexus:reading"))}catch{/* optional */}
    db.transaction("rw", db.settings, async () => {
      const previous = trailOf((await db.settings.get(trailKey))?.value);
      const ordered = [id, ...previous.filter(item => item !== id)];
      await db.settings.put({ id: trailKey, value: ordered.slice(0, 100) });
    }).then(() => {changed(id);return client.invalidateQueries({ queryKey: ["workshop"] })})
      .catch(() => setFailed(true));
  }, [id, client]);
  return failed;
}

export function CourseEntry({ cover = false,progress }: { cover?: boolean; progress?: Progress } = {}) {
  const { data, error } = useSteps();
  const events = useQuery({ queryKey: ["events"], queryFn: () => db.events.toArray() });
  if (error || events.error) return <Link to="/workshop">Открыть маршрут без рекомендации</Link>;
  if (!data || !events.data) return <p>Проверяем сохранённое место…</p>;
  const { visits, pending, steps } = data;
  const done = new Set(events.data.filter(e => e.correct).map(e => e.assessmentId));
  // Profiles created before lesson visits were tracked still have dated quiz attempts.
  const legacy = !visits.length && !steps.some(Boolean)
    ? events.data.filter(e => e.type === "quiz-submitted")
      .sort((a,b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt))
      .map(e => "lesson-" + e.lessonId)
    : [];
  const recent = [...visits, ...legacy].find(id => {
    const lesson = lessons.find(l => "lesson-" + l.id === id);
    return lesson ? lesson.assessmentIds.some(a => !done.has(a)) : topics[pending[0]]?.id === id;
  });
  const lesson = lessons.find(l => "lesson-" + l.id === recent);
  const remaining = lesson?.practiceTasks.findIndex(t => !done.has(t.id)) ?? -1;
  const resume = remaining > 0 ? "?task=" + (remaining + 1) : "";
  const topic = topics[pending[0]];
  const started = visits.length || events.data.length || steps.some(Boolean);
  const to = lesson ? "/lesson/" + lesson.id + resume :
    topic ? "/workshop/" + topic.id : "/labs";
  if (cover) {
    let saved;
    try{saved=readBookmark(localStorage.getItem(profileKey(bookmarkKey)))}catch{/* optional */}
    let reading=false;
    try{reading=localStorage.getItem(profileKey("nexus:reading"))===saved?.id}catch{/* optional */}
    const resumeScene=saved&&progress?.open(saved)&&(!started||reading||saved.kind==="end");
    const resumeTo=saved&&resumeScene?"/port-shift?scene="+saved.id:!topic&&!lesson?"/port-shift?chapter="+(progress?.current.number??7)+"#chapter":to;
    if(account&&new URLSearchParams(location.search).get("resume")==="1"){
      if(started||resumeScene)return <Navigate replace to={resumeTo}/>;
      return <Navigate replace to="/port-shift?scene=3-start"/>;
    }
    return <Link className="port-start" to={started||resumeScene ? resumeTo : "/port-shift?scene=3-start"}>{started||resumeScene ? "Продолжить" : "Начать обучение"}</Link>
  }
  return <>
    {!started && <p>Первый урок проходит в браузере без Docker и виртуальной машины. Локальная Academy с Docker понадобится для живых лабораторий Linux.</p>}
    <h2>{lesson?.title ?? topic?.title ?? "Практика на сервисе"}</h2>
    <p>{lesson ? "Материал из каталога · продолжи с первого нерешённого задания" :
      topic ? labels[steps[pending[0]]] + " · около " + topic.minutes + " мин · учебные данные" :
      "Разборы завершены. Узнай, как перейти к практике Linux на своём компьютере."}</p>
    <Link className="button primary" to={to}>{started ? "Продолжить" : "Начать"}</Link>
    <div className="button-row"><Link className="text-button" to="/workshop">Все этапы и лаборатории</Link> · {topics.length} мини-тем</div>
  </>;
}

export function TopicList() {
  const { data, error } = useSteps();
  if (error) return <p role="alert">Не удалось загрузить шаги практикума.</p>;
  if (!data) return <p>Загружаем этапы…</p>;
  const { steps, pending } = data;
  const [current, next] = pending;
  const passed = steps.filter((s) => s === 4).length;
  return (
    <section>
      <h1>Миссии и практика по главам</h1>
      <p>
        Начни с жалобы на сайт. Найди рабочую папку, прочитай настройки и проверь запрос по журналу. У каждого навыка есть мини-экзамен. Затем
        запусти сервис в терминале и передай смену. Для зачёта лаборатории нужен результат проверки на твоём компьютере.
      </p>
      <p>
        <strong>
          Сдано мини-экзаменов на учебных данных — {passed} из {topics.length}
        </strong>
      </p>
      {current !== undefined ? (
        <>
          <p>
            Сейчас — {topics[current].title} · {labels[steps[current]]}
          </p>
          <Link
            className="button secondary"
            to={"/workshop/" + topics[current].id}
          >
            Продолжить · {topics[current].title}
          </Link>
          <p>
            Далее —{" "}
            {next !== undefined
              ? topics[next].title
              : "запуск сервиса в терминале"}
          </p>
        </>
      ) : (
        <p>Все разборы пройдены. Настоящий сервис запускается отдельно на своём компьютере.</p>
      )}
      <p>Материалы каталога доступны из каждого разбора. После блока открой нужное задание по названию. Рядом есть ссылка на урок для подготовки. Без Docker можно продолжить разборы, практический зачёт останется открытым.</p>
      <p><Link to="/labs#setup-windows">Подготовить Windows и WSL2</Link> · <Link to="/labs#setup-mac">Подготовить Mac</Link></p>
      <p>Все 42 миссии доступны в браузере. Для 20 лабораторий нужны Docker и локальный агент на Windows с WSL2 Ubuntu или Mac. У девяти занятий Junior свои условия, их квитанции учитываются отдельно и требуют полной установки Junior.</p>
      <BlockProgress />
    </section>
  );
}

export function FilePreparation() {
  return <p>Перед первой файловой лабораторией «{labName("first-day-files")}» пройди по порядку{" "}
    <Link to="/lesson/terminal-basics">работу в терминале</Link>,{" "}
    <Link to="/lesson/linux-navigation">навигацию</Link>,{" "}
    <Link to="/lesson/files-create">создание файлов и каталогов</Link>,{" "}
    <Link to="/lesson/files-copy-move">копирование и перемещение</Link>, затем{" "}
    <Link to="/lesson/files-read-delete">чтение и безопасное удаление</Link>.
  </p>;
}

function LabLink({ id }: { id: string }) {
  return <Link to={"/labs?task=" + id}>{labName(id)}</Link>;
}

export function BlockProgress({ interview = false }: { interview?: boolean }) {
  const { data } = useSteps();
  const events = useQuery({ queryKey: ["events"], queryFn: () => db.events.toArray() });
  const proofs = useProofs();
  useEffect(() => {
    if (data && events.data && location.hash.startsWith("#block-"))
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [data, events.data]);
  const passed = new Set(proofs.data?.filter(r=>String(r.value).startsWith("ok:")).map(r=>r.id.slice(6)));
  if (events.error || proofs.error) return <p role="alert">Не удалось загрузить результаты практики.</p>;
  if (!data || !events.data) return null;
  return <>
    <h2>{interview ? "Первая работа · подготовка к защите" : "Этапы первой работы"}</h2>
    <p>Мини-экзамены проверяют разбор данных. Зачёт лаборатории виден у связанных мини-тем. Он не закрывает мини-экзамен. Подписанную квитанцию можно импортировать в разделе «Лаборатории». Самостоятельность и объяснение решений обсуждаются на защите.</p>
    {blocks.map((block, number) => {
      const items = topics.map((topic, index) => ({ topic, index }))
        .filter(({topic}) => block.topics.includes(topic.id));
      const chapterLabs = labsFor(story.chapters[number]).map(l=>l.id);
      const missing = items.filter(({index}) => data.steps[index] !== 4);
      const lesson = lessons.find(l => l.id === block.question)!;
      return <section id={"block-" + block.topics.at(-1)} key={block.question}>
        <h3>{number + 1}. {block.title}</h3>
        <p>{block.outcome}</p>
        <strong>Разборы · {items.length - missing.length} из {items.length}</strong>
        <ol>
          {items.map(({topic, index}) => <li key={topic.id} aria-current={index === data.pending[0] ? "step" : undefined}>
            <Link to={"/workshop/" + topic.id}>{topic.title}</Link> · {topic.minutes} мин · {labels[data.steps[index]] ?? "экзамен сдан"}<Practice ids={story.labs.filter(l=>l.topic===topic.id).map(l=>l.id)}/>
          </li>)}
        </ol>
        <JuniorLinks after={block.topics.at(-1)!} />
        {chapterLabs.length > 0 && <>
          <Link to="/labs">О локальной практике</Link>
          {chapterLabs.includes("first-day-files") && <FilePreparation />}
          <ul>{chapterLabs.map(id => {
            const source = lessons.find(l => l.labIds.includes(id))!;
            return <li key={id}><LabLink id={id} /> · {passed.has(id) ? "Практика зачтена" : "нужна практика"} ·{" "}
              <Link to={"/lesson/" + source.id} aria-label={"Урок к заданию «" + labName(id) + "»"}>Урок</Link></li>;
          })}</ul>
        </>}
        {interview && <p><strong>Объясни вслух. </strong>{lesson.interviewQuestions[0]} Приведи пример из своего задания, опиши ошибку и способ повторной проверки.</p>}
      </section>;
    })}
    <p>Короткие работы по Kubernetes и планированию инфраструктуры доступны в выпускных заданиях.</p>
    <Link to={interview ? "/workshop" : "/career"}>{interview ? "К маршруту" : "Подготовиться к собеседованию"}</Link>
  </>;
}

export function shuffle<T>(choices: readonly T[]) {
  const order = [...choices];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

function QuizChoices({topic,busy,onCorrect,back}:{topic:Topic;busy:boolean;onCorrect:()=>void;back:()=>void}){
 const [order,reorder]=useState(()=>shuffle(topic.choices));
 const [selected,select]=useState("");
 const [error,setError]=useState("");
 const ref=useRef<HTMLParagraphElement>(null);
 const group=useRef<HTMLFieldSetElement>(null);
 function check(){
  const index=topic.choices.indexOf(selected);
  if(index===topic.right)return onCorrect();
  setError(topic.feedback[index]);
  requestAnimationFrame(()=>ref.current?.focus());
 }
 function retry(){
  const next=shuffle(topic.choices);
  if(next.every((v,i)=>v===order[i]))next.push(next.shift()!);
  reorder(next);setError("");select("");
  requestAnimationFrame(()=>group.current?.querySelector("input")?.focus());
 }
 return <>
 <fieldset ref={group} disabled={busy||!!error}><legend>{topic.question}</legend>
 {order.map(choice=><label key={choice} className="answer"><input name={topic.id} type="radio" checked={selected===choice} onChange={()=>select(choice)}/>{choice}</label>)}</fieldset>
 {error&&<p ref={ref} tabIndex={-1} role="alert" className="error-box">«{selected}». {error}</p>}
 <div className="mission-actions"><button type="button" onClick={back}>← Вернуться назад</button>
 <button className="button primary" disabled={!selected||busy} onClick={error?retry:check}>{error?"Попробовать снова":"Проверить ответ"}</button></div>
 </>
}

export function MiniTopic({ topic }: { topic: Topic }) {
  const pos = topics.indexOf(topic);
  const { data, error } = useSteps();
  const client = useQueryClient();
  const [step, setStep] = useState<number>();
  const [output, setOutput] = useState("");
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
  const [hint, setHint] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);
  const heading=useRef<HTMLHeadingElement>(null);
  const alert=useRef<HTMLParagraphElement>(null);
  useEffect(()=>{if(feedback)alert.current?.focus()},[feedback]);
  const visitFailed = useVisit(topic.id);
  const {p:progress}=useProgress(step);
  if (error) return <p role="alert">Не удалось прочитать сохранённый этап.</p>;
  if (!data) return <p>Открываем мини-тему…</p>;
  const { steps, pending } = data;
  const phase = step ?? steps[pos];
  const isCommand = topic.files && /^(pwd|ls|cat|tail|grep|ps|id)(\s|$)/.test(answer.trim());
  const example = phase === 2 ? topic.practice : topic.exam;
  function show(n: number) {
    setOutput("");
    setAnswer("");
    setHint(0);
    setFeedback("");
    setStep(n);
    requestAnimationFrame(()=>heading.current?.focus({preventScroll:true}));
  }
  async function advance() {
    if (busy) return;
    const target = phase + 1;
    const owner=account?.id;
    setBusy(true);
    try {
      const advanced=await db.transaction("rw", db.settings, async () => {
        const id = key(topic.id);
        const row = await db.settings.get(id);
        if (Number(row?.value ?? 0) >= target) return false;
        await db.settings.put({ id, value: target });
        return true;
      });
      if(advanced)changed(topic.id);
      if(advanced)void study(owner,target===4?topic.id:undefined);
      await client.invalidateQueries({ queryKey: ["workshop"] });
      show(target);
    } catch {
      setFeedback(
        "Не удалось сохранить шаг. Проверь доступ к локальному хранилищу.",
      );
    } finally {
      setBusy(false);
    }
  }
  const block = blocks.find(b => b.topics.at(-1) === topic.id);
  const next = topics[pos+1]??topics[pending.find(i=>i!==pos)??-1];
  const mission=missions[pos];
  const chapter=story.chapters.find(c=>c.missions.includes(mission))!;
  const linked=story.labs.filter(l=>l.topic===topic.id);
  const missing=labsFor(chapter).find(l=>!progress?.labs.has(l.id));
  const after=chapter.scenes.find(s=>s.kind==="out")!;
  const previous=pos?"/workshop/"+topics[pos-1].id:"/port-shift?scene=4-in";
  return (
    <article className="reading panel workshop mission">
      <Link to={"/port-shift?chapter="+chapter.number+"#chapter"} className="kicker">Глава {chapter.number} · {chapter.title} / Миссия {mission.number} из 42</Link>
      <h1 ref={heading} tabIndex={-1}>{topic.title}</h1>
      {phase===0&&<aside className="brief"><b>{mission.title}</b><p>{mission.lines[0].text}</p>
      <details><summary>Разговор на смене</summary>{mission.lines.slice(1).map((l,i)=><p key={i}><b>{l.who}</b> {l.text}</p>)}</details></aside>}
      {visitFailed && <p role="alert">Не удалось запомнить место в маршруте.</p>}
      <ol className="stages" aria-label="Этапы миссии">
        {[...labels,"Зачёт"].map((label,i)=><li key={label} aria-current={i===phase?"step":undefined}>
          <button type="button" disabled={busy||i>steps[pos]} onClick={()=>show(i)}>{i+1} · {label}</button></li>)}
      </ol>
      <h2 aria-live="polite">{labels[phase] ?? "Зачёт за мини-экзамен"}</h2>
      {phase === 0 && (
        <>
          <p>{topic.why}</p>
          <div className="worked"><h3>Разберём пример</h3>
          {topic.sample&&<pre>{topic.sample}</pre>}<p>{topic.example}</p>
          <p>Пример записи ответа · <code>{topic.format}</code></p></div>
          {topic.reference&&<details><summary>Справка · {topic.reference.title}</summary><p>{topic.reference.body}</p></details>}
          <div className="mission-actions"><Link to={previous}>← Вернуться назад</Link>
          <button className="button primary" disabled={busy} onClick={advance}>Далее</button></div>
        </>
      )}
      {phase===1&&<QuizChoices topic={topic} busy={busy} onCorrect={advance} back={()=>show(0)}/>}
      {(phase === 2 || phase === 3) && (
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy) return;
            if (isCommand) {
              const result = trainingFiles(phase === 3)(answer);
              setOutput(previous => topic.id === "process-groups" && previous
                ? [...new Set([...previous.split("\n\n"), result])].join("\n\n")
                : result);
              setAnswer("");
              setFeedback("");
              return;
            }
            const words = answer.trim().split(/\s+/);
            const fields=topic.format.split(" ").length;
            if(!answer.trim()){setFeedback("Введи ответ перед проверкой.");return}
            if(words.length!==fields||/[;,]/.test(answer)||(topic.id==="fact"&&!/^[A-Za-z]\d+\s+\d{3}$/.test(answer.trim()))){
              setFeedback("Проверь формат. Значений нужно "+fields+". Пример записи — "+topic.format+".");return;
            }
            const word = topic.caseInsensitiveWord;
            if (word && words[1]?.toLowerCase() === word) words[1] = word;
            const submitted = words.join(" ");
            if (phase === 3) {
              setBusy(true);
              try {
                const bytes = new TextEncoder().encode(topic.id + "\n" + submitted);
                const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
                if (Array.from(digest, n => n.toString(16).padStart(2, "0")).join("") !== example[1]) {
                  setFeedback("Результат не подтверждён. Проверь свой разбор или вернись к практике.");
                  return;
                }
              } catch {
                setFeedback("Проверка недоступна. Открой Academy по HTTPS или на локальном адресе.");
                return;
              } finally {
                setBusy(false);
              }
            }
            if (topic.files && !hasEvidence(topic.id, output, phase === 3 ? submitted : example[1], phase === 3)) {
              setFeedback(phase === 3 && output ? "Вывод не подтверждает результат. Перепроверь его или вернись к практике." : phase === 2 && output
                ? "Вывод пока не подходит для проверки. Сверь команду и путь с заданием. Если нужно, открой подсказку."
                : "Сначала получи вывод для задания в учебном терминале.");
              return;
            }
            if (phase === 3 || submitted === example[1]) {
              void advance();
            } else {
              setFeedback("Пока не совпало. "+topic.practiceMistake);
            }
          }}
        >
          <p>
            {phase === 2
              ? <span role="status">Практика в браузере. {topic.files?"Получи данные командой в поле ниже.":"Используй данные ниже."} Верный результат откроет самостоятельный экзамен.</span>
              : "Новый случай в браузере. Реши самостоятельно. Верный результат даст зачёт за мини-экзамен."}
          </p>
          <pre>{example[0]}</pre>
          {topic.files && (
            <>
              <p>Учебный терминал в браузере. Введи команду и нажми Enter.
                Сначала получи нужный вывод, затем отправь ответ в том же поле. Команды работают только с учебными данными. Переход на другой этап очищает вывод.</p>
              <output style={{ whiteSpace: "pre-wrap" }}>{output}</output>
            </>
          )}
          <label>
            {topic.task}
            <small className="format">Значений — {topic.format.split(" ").length}. {topic.format.includes(" ")?"Раздели их пробелами. ":""}Формат на других данных · <code>{topic.format}</code></small>
            <input
              value={answer}
              autoComplete="off"
              disabled={busy}
              onChange={(event) => {
                setAnswer(event.target.value);
                setFeedback("");
              }}
            />
          </label>
          {phase===2&&topic.reference&&<details><summary>Справка · {topic.reference.title}</summary><p>{topic.reference.body}</p></details>}
          {phase===2&&<>
            {hint<2&&<button type="button" onClick={()=>setHint(hint+1)}>{hint?"Ещё подсказка":"Подсказка"}</button>}
            <div aria-live="polite">
              {hint>0&&<p>{topic.nudge}</p>}
              {hint>1&&<p>{topic.hint}</p>}
            </div>
          </>}
          {feedback&&<p ref={alert} tabIndex={-1} role="alert" className="error-box">{feedback}</p>}
          <div className="mission-actions">
            <button type="button" disabled={busy} onClick={()=>show(phase-1)}>{phase===3?"← Вернуться к практике":"← Вернуться назад"}</button>
            <button type="submit" className="button primary" disabled={busy}>{isCommand?"Выполнить":"Проверить результат"}</button>
          </div>
        </form>
      )}
      {phase<2&&feedback&&<p role="alert">{feedback}</p>}
      {phase === 4 && (
        <>
          <p>
            Ответ совпал с учебными данными. Работа в реальной среде
            проверяется отдельно.
          </p>
          {block && <JuniorLinks after={topic.id} />}
          {progress?.outcome(topic.id)&&<p className="r1-after">{progress.outcome(topic.id)}</p>}
          {topic.id==="path"&&<FilePreparation/>}
          {linked.filter(l=>!block||l.id!==missing?.id).map(l=><p key={l.id}><LabLink id={l.id}/><Practice ids={[l.id]}/></p>)}
          <div className="mission-actions"><button onClick={()=>show(3)}>← Вернуться назад</button>
          {block&&missing?<Link className="button primary" to={"/labs?task="+missing.id}>К практике · {labName(missing.id)}</Link>:
           block&&progress?.open(after)?<Link className="button primary" to={"/port-shift?scene="+after.id}>Итоги главы</Link>:
           block&&progress?.current.number===7?<Link className="button primary" to="/labs#final-proof">Финал и защита</Link>:
           block?<Link className="button primary" to={"/port-shift?chapter="+(progress?.current.number??1)+"#chapter"}>Что осталось до итогов</Link>:
           <Link className="button primary" to={next?"/workshop/"+next.id:"/workshop"}>Далее · {next?.title??"Карта"}</Link>}</div>
          {block&&!missing&&next&&<p><Link to={"/workshop/"+next.id}>К следующей миссии · {next.title}</Link></p>}
          {block&&missing&&next&&<p><Link to={"/workshop/"+next.id}>Продолжить в браузере · {next.title}</Link>. Для завершения главы вернись к практике.</p>}

        </>
      )}
      <Link to={"/lesson/" + topic.lesson}>Открыть связанный урок</Link>
    </article>
  );
}

export function TopicPage({ id }: { id?: string }) {
  const topic = topics.find((t) => t.id === id);
  const {data,error}=useSteps();
  if(error)return <p role="alert">Не удалось прочитать шаги.</p>;
  if(!data)return <p>Сверяем прогресс…</p>;
  const pos=topic?topics.indexOf(topic):-1;
  const need=data.steps.findIndex((v,i)=>i<pos&&v!==4);
  if(topic&&need>=0&&!data.steps[pos])return <article className="reading panel mission">
    <h1>{topic.title}</h1><p>Сначала заверши предыдущие миссии. Ближайшая — «{topics[need].title}». Сохранённый этап — {labels[data.steps[need]]}.</p>
    <Link className="button primary" to={"/workshop/"+topics[need].id}>Продолжить · {topics[need].title}</Link></article>;
  return topic ? (
    <MiniTopic key={topic.id} topic={topic} />
  ) : (
    <Link to="/workshop">К списку мини-тем</Link>
  );
}
