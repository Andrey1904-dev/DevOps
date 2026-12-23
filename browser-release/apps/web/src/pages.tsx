import LabSetup from "../../../../apps/web/src/LabSetup";
import {startSync,changed} from "./progress";
import {study} from "./telegram";
import {account} from "./session";
import { PortShift, PortContext, NexusHeader } from "./PortShift";
import { FinalAssignments } from "./FinalAssignments";
import {JuniorGuide} from "./Junior";
import guides from "../../../content/junior.json";
import {JuniorPath} from "../../../../apps/web/src/JuniorPath";
import {Defense} from "../../../../apps/web/src/Defense";
import {Proof,Practice,useProofs,labName} from "./Proof";
import {useEffect,useState,useRef} from "react";
import {createRoot} from "react-dom/client";
import {BrowserRouter,Link,Route,Routes,useLocation,useParams} from "react-router-dom";
import {QueryClient,QueryClientProvider,useQuery} from "@tanstack/react-query";
import {TopicList,TopicPage,TopicLink,BlockProgress,useVisit,shuffle} from "./ServiceRoute";
import {db,openProfile} from "./storage";
import lessons from "../../../content/lessons/index.json";
import "./styles.css";
import "./missions.css";

const client=new QueryClient({defaultOptions:{queries:{retry:false,networkMode:"always"}}});
function CareerSkills(){
 const {data,error}=useProofs();
 if(error)return <p role="alert">Не удалось прочитать результаты практики.</p>;
 if(!data)return <p>Читаем результаты…</p>;
 const labs=new Set(data.filter(r=>String(r.value).startsWith("ok:")).map(r=>r.id.slice(6)));
 return <JuniorPath pages passed={lessons.filter(l=>l.labIds.some(id=>labs.has(id))).map(l=>l.id)}/>;
}
function Local(){
  const {search}=useLocation();
  const params=new URLSearchParams(search);
  const guide=guides.find(g=>String(g.id)===params.get("junior"));
  if(guide)return <JuniorGuide guide={guide} part={params.get("part")}/>;
  return <article className="reading panel">
    <span className="kicker">NEXUS · Практика</span><h1>Лаборатории на Windows и Mac</h1>
    <p>На Pages ты получаешь код и возвращаешь результат. Стенд работает в Docker на твоём компьютере. Поле учебных команд в миссии для этого не подходит.</p>
    <LabSetup/>
    <p><Link to="/workshop">Все миссии и подготовка</Link> · <Link to="/workshop#junior-final">Выпускные работы</Link> · <a href="#final-proof">Защита</a></p>
    <Proof key={search} context={task => <PortContext task={task}/>}/>
    <section id="final-proof">
      <h2>Финал и портфель</h2>
      <p>Для инцидента нужны обе квитанции задания №7 из отдельной полной установки Junior. Публичный main не содержит этого стенда. Для выпуска и отката выбери соответствующее задание в «Моей практике» выше.</p>
      <p><Link to="/labs?junior=9">Условия защиты и пробного интервью</Link></p>
      <Defense notes={db.settings} pages/>
    </section>
    <Link to="/port-shift#map">К карте глав</Link>
  </article>
}
function Catalog(){
  return <article className="reading panel"><h1>Каталог уроков</h1>
    <p>65 кратких карточек и 132 задания на понимание. Для последовательной практики открой <Link to="/workshop">маршрут NEXUS</Link>.</p>
    <ol>{lessons.map(l=><li key={l.id}><Link to={"/lesson/"+l.id}>{l.title}</Link></li>)}</ol>
  </article>
}
type LessonData=typeof lessons[number];
function Quiz({lesson,task,number}:{number:number;lesson:LessonData; task:LessonData["practiceTasks"][number]}){
  const [picked,setPicked]=useState<string[]>([]);
  const [message,setMessage]=useState("");
  const [hints,setHints]=useState(0);
  const [order,reorder]=useState(()=>shuffle(task.options));
  const [retrying,setRetrying]=useState(false);
  const alert=useRef<HTMLParagraphElement>(null);
  const answers=useRef<HTMLDivElement>(null);
  const multiple=task.correctOptionIds.length>1;
  function retry(){
    const next=shuffle(task.options);
    if(next.every((o,i)=>o.id===order[i].id))next.push(next.shift()!);
    reorder(next);
    setPicked([]);
    setRetrying(false);
    setMessage("");
    requestAnimationFrame(()=>answers.current?.querySelector("input")?.focus());
  }
  const {data:done}=useQuery({queryKey:["answer",task.id],queryFn:async()=>!!(await db.events.get(task.id))?.correct});
  async function check(){
    if(picked.length!==task.correctOptionIds.length || !picked.every(id=>task.correctOptionIds.includes(id))){
      const errors=order.flatMap(option=>
        picked.includes(option.id)&&"reason" in option ? ["«"+option.text+"» "+option.reason] : []);
      setMessage(errors.join(" ")||"Выбранные утверждения верны, но ответ неполный. Проверь остальные варианты.");
      setRetrying(true);
      requestAnimationFrame(()=>alert.current?.focus());
      return;
    }
    try{
      const owner=account?.id;
      await db.events.put({assessmentId:task.id,type:"quiz-submitted",lessonId:lesson.id,occurredAt:new Date().toISOString(),correct:true});changed("lesson-"+lesson.id);
      void study(owner);
      await client.invalidateQueries({queryKey:["events"]});
      await client.invalidateQueries({queryKey:["answer",task.id]});
      setMessage("");
    }catch{setMessage("Браузер не смог сохранить ответ. Проверь доступ к хранилищу.")}
  }
  return <section id={"task-"+number}><h2>{task.prompt}</h2>
    {done?<p role="status"><strong>Проверка понимания пройдена. </strong>{task.explanation}</p>:<>
      <p>{multiple?"Выбери все подходящие ответы.":"Выбери один ответ."}</p>
      <div ref={answers}>{order.map(o=><label key={o.id} className="answer">
        <input disabled={retrying} type={multiple?"checkbox":"radio"} name={task.id} checked={picked.includes(o.id)}
         onChange={e=>{setMessage("");setPicked(task.correctOptionIds.length===1?[o.id]:e.target.checked?[...picked,o.id]:picked.filter(id=>id!==o.id))}}/>{o.text}</label>)}</div>
      <div className="button-row"><button className="button primary" disabled={!picked.length} onClick={retrying?retry:check}>{retrying?"Попробовать снова":"Проверить ответ"}</button>
      {!lesson.id.endsWith("-exam")&&hints<task.hints.length&&<button className="button secondary" onClick={()=>setHints(hints+1)}>{hints?"Ещё подсказка":"Подсказка"}</button>}</div>
      <div aria-live="polite">{task.hints.slice(0,hints).map((text,i)=><p key={i}>{text}</p>)}</div>
    </>}
    {message&&<p role="alert" ref={alert} tabIndex={-1}>{message}</p>}
  </section>
}
function Lesson({lesson}:{lesson:LessonData}){
  const failed=useVisit("lesson-"+lesson.id);
  const next=lessons[lessons.indexOf(lesson)+1];
  return <article className="reading panel">
    <Link to="/academy">Каталог уроков</Link><h1>{lesson.title}</h1><Practice ids={lesson.labIds}/>
    {failed&&<p role="alert">Не удалось сохранить позицию.</p>}
    <p>{lesson.concept}</p>
    <div className="worked">
      <h2>Разберём пример</h2>
      <pre>{lesson.example}</pre>
      <p>{lesson.walk}</p>
    </div>
    <details><summary>Чему научишься</summary><ul>{lesson.learningObjectives.map(o=><li key={o}>{o}</li>)}</ul></details>
    <p>Пример можно разобрать прямо здесь. Выбери ответ и нажми «Проверить ответ». Успех сохранится в этом профиле.</p>
    {lesson.labIds.length>0&&<aside className="brief">
      <p>Практика проверяется отдельно на Windows с WSL2 Ubuntu или на Mac. Понадобятся Docker и локальный агент. Открой инструкцию, получи код попытки и верни квитанцию после проверки. Дата в журнале подтвердит зачёт.</p>
      {lesson.labIds.map(id=><Link key={id} to={"/labs?task="+id}>{labName(id)}</Link>)}
    </aside>}
    {lesson.id==="linux-workspace"&&<Link to="/labs">Подготовка Windows и Mac</Link>}
    <TopicLink lesson={lesson.id}/>
    {lesson.practiceTasks.map((t,index)=><Quiz key={t.id} number={index+1} task={t} lesson={lesson}/>)}
    <p>Вопрос для собеседования · {lesson.interviewQuestions[0]}</p>
    <div className="button-row"><Link to="/workshop">Вернуться к маршруту</Link>
    {next&&<Link to={"/lesson/"+next.id}>Следующий урок · {next.title}</Link>}</div>
  </article>
}
function RouteLesson(){
  const {id}=useParams(); const l=lessons.find(x=>x.id===id);
  return l?<Lesson key={l.id} lesson={l}/>:<Catalog/>
}
function Topic(){const {id}=useParams();return <TopicPage id={id}/>}
function App(){
 const {pathname,hash,search}=useLocation();
 useEffect(()=>{
   if(pathname.startsWith("/labs") && (hash==="#setup-windows" || hash==="#setup-mac")){
     const guide=document.getElementById(hash.slice(1));
     if(guide instanceof HTMLDetailsElement){guide.open=true;guide.scrollIntoView();return;}
   }
   const task = new URLSearchParams(search).get("task");
   const section = pathname.startsWith("/lesson/") && task ? document.getElementById("task-"+task) : null;
   if(section) section.scrollIntoView();
   else if(["#map","#journal","#chapter","#final-proof","#junior-final"].includes(hash))document.getElementById(hash.slice(1))?.scrollIntoView();
   else window.scrollTo(0,0);
 },[pathname,hash,search]);
 if ((pathname === "/" || pathname.replace(/\/$/,"") === "/port-shift"))
   return <PortShift/>;
 return <div className="sunset r1 nexus-study">
   <NexusHeader/>
   <main id="main"><Routes>
    <Route path="/workshop" element={<article className="reading panel"><p><Link to="/port-shift">NEXUS · Карта глав</Link></p><Link to="/workshop#junior-final">Выпускные работы Junior</Link><TopicList/><FinalAssignments pages/></article>}/>
    <Route path="/workshop/:id" element={<Topic/>}/>
    <Route path="/lesson/:id" element={<RouteLesson/>}/>
    <Route path="/academy" element={<Catalog/>}/>
    <Route path="/career" element={<article className="reading panel"><h1>Карьерный центр</h1><CareerSkills/><h2>Собеседование</h2><Link to="/labs#final-proof">Финал и портфель</Link><BlockProgress interview/></article>}/>
    <Route path="/labs" element={<Local/>}/>
    <Route path="*" element={<Link to="/">К началу</Link>}/>
   </Routes></main>
   <footer>NEXUS · From Zero<br/>{account?"Учебные шаги сохраняются автоматически.":"Гостевой прогресс хранится только на этом устройстве."}</footer>
 </div>
}
void openProfile().then(()=>startSync(client)).then(()=>createRoot(document.getElementById("root")!).render(<QueryClientProvider client={client}><BrowserRouter basename="/DevOps"><App/></BrowserRouter></QueryClientProvider>));
