import { PortShift, PortContext, storyEnabled, StoryLink } from "./PortShift";
import { FinalAssignments } from "./FinalAssignments";
import {JuniorGuide} from "./Junior";
import guides from "../../../content/junior.json";
import {JuniorPath} from "../../../../apps/web/src/JuniorPath";
import {Defense} from "../../../../apps/web/src/Defense";
import {Proof,Practice,useProofs} from "./Proof";
import {useEffect,useState} from "react";
import {createRoot} from "react-dom/client";
import {BrowserRouter,Link,NavLink,Route,Routes,useLocation,useParams} from "react-router-dom";
import {QueryClient,QueryClientProvider,useQuery} from "@tanstack/react-query";
import {CourseEntry, FilePreparation,TopicList,TopicPage,TopicLink,BlockProgress,useVisit} from "./ServiceRoute";
import {Account} from "./Account";
import {db,openProfile} from "./storage";
import lessons from "../../../content/lessons/index.json";
import "./styles.css";

const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
function Home(){
  return <article className="reading panel cover">
    <span className="kicker">NEXUS · ПЕРВАЯ РАБОТА</span>
    <h1>От первого запроса до отката сервиса</h1>
    <p>Разберись, почему сайт не отвечает. Научись читать журналы, проверять права и выпускать изменения. Начни с одного наблюдения, даже если ты впервые слышишь о Linux.</p>
    <p><strong>42 мини-темы · 7 блоков</strong> · теория, мини-тест, практика и экзамен</p>
    <section><CourseEntry/><p><StoryLink/></p></section>
    <p><Link to="/career">Первые шаги к первой работе</Link></p>
    <Link to="/labs">Чем тренажёр отличается от практики на Linux?</Link>
  </article>
}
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
    <span className="kicker">ПРАКТИКА · ДВА РЕЖИМА</span><h1>Лаборатории Linux</h1>
    <FilePreparation />
    <h2>Здесь, в браузере</h2>
    <p>Можно пройти все 42 мини-темы. Учебный терминал работает с подготовленными данными. Он не выполняет команды на твоём компьютере. Сайт не подключается к Docker или локальному агенту.</p>
    <p>Для первого занятия с файлами выбери «Итоговая миссия: передача смены». Если Docker недоступен, запусти Docker Desktop и дождись готовности. Техническая приёмка для занятий не нужна.</p>
    <p><Link to="/workshop">К девяти заданиям Junior в блоках маршрута</Link></p>
    <p><Link to="/workshop#junior-final">Выпускные работы Junior</Link></p>
    <a href="#final-proof">К финалу и портфелю</a>
    <Proof key={search} context={task => <PortContext task={task}/>}/>
    <section id="final-proof">
      <h2>Финал и портфель</h2>
      <p>Самостоятельный инцидент проходит на Маке. В локальной Academy открой «Практикум NEXUS» и перейди к финалу. Для выпуска и отката выбери соответствующее задание в «Моей практике» выше.</p>
      <p><Link to="/labs?junior=9">Условия защиты и пробного интервью</Link></p>
      <Defense notes={db.settings} pages/>
    </section>
    <h2>На своём компьютере</h2>
    <p>Для 20 лабораторий нужна отдельная локальная установка DevOps Academy, Docker и учебные образы. Если академия уже установлена, открой её локальную версию, выбери «Лаборатории» и следуй инструкции подключения агента. Найди задание по названию из маршрута.</p>
    <p>Без агента можно продолжать все браузерные занятия. Отчёты и команды остаются на Маке.</p>
    <Link className="button primary" to="/workshop">К мини-темам</Link>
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
  const {data:done}=useQuery({queryKey:["answer",task.id],queryFn:async()=>!!(await db.events.get(task.id))?.correct});
  async function check(){
    if(picked.length!==task.correctOptionIds.length || !picked.every(id=>task.correctOptionIds.includes(id))){
      setMessage("Пока не совпало. Проверь условия задания и попробуй снова.");return;
    }
    try{
      await db.events.put({assessmentId:task.id,type:"quiz-submitted",lessonId:lesson.id,occurredAt:new Date().toISOString(),correct:true});
      await client.invalidateQueries({queryKey:["events"]});
      await client.invalidateQueries({queryKey:["answer",task.id]});
      setMessage("");
    }catch{setMessage("Браузер не смог сохранить ответ. Проверь доступ к хранилищу.")}
  }
  return <section id={"task-"+number}><h2>{task.prompt}</h2>
    {done?<p role="status"><strong>Проверка понимания пройдена. </strong>{task.explanation}</p>:<>
      <p>{task.correctOptionIds.length>1?"Выбери все подходящие ответы.":"Выбери один ответ."}</p>
      {task.options.map(o=><label key={o.id} className="answer">
        <input type={task.correctOptionIds.length>1?"checkbox":"radio"} name={task.id} checked={picked.includes(o.id)}
         onChange={e=>{setMessage("");setPicked(task.correctOptionIds.length===1?[o.id]:e.target.checked?[...picked,o.id]:picked.filter(id=>id!==o.id))}}/>{o.text}</label>)}
      <div className="button-row"><button className="button primary" disabled={!picked.length} onClick={check}>Проверить ответ</button>
      {hints<task.hints.length&&<button className="button secondary" onClick={()=>setHints(hints+1)}>Подсказка</button>}</div>
      {task.hints.slice(0,hints).map((text,i)=><p key={i}>{text}</p>)}
    </>}
    {message&&<p role="alert">{message}</p>}
  </section>
}
function Lesson({lesson}:{lesson:LessonData}){
  const failed=useVisit("lesson-"+lesson.id);
  const next=lessons[lessons.indexOf(lesson)+1];
  return <article className="reading panel">
    <Link to="/academy">Каталог уроков</Link><h1>{lesson.title}</h1><Practice ids={lesson.labIds}/>
    {failed&&<p role="alert">Не удалось сохранить позицию.</p>}
    <p>{lesson.description}</p><ul>{lesson.learningObjectives.map(o=><li key={o}>{o}</li>)}</ul>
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
   const task = new URLSearchParams(search).get("task");
   const section = pathname.startsWith("/lesson/") && task ? document.getElementById("task-"+task) : null;
   if(section) section.scrollIntoView();
   else if(["#map","#journal","#chapter","#final-proof","#junior-final"].includes(hash))document.getElementById(hash.slice(1))?.scrollIntoView();
   else window.scrollTo(0,0);
 },[pathname,hash,search]);
 if ((pathname === "/" || pathname.replace(/\/$/,"") === "/port-shift") && storyEnabled(false))
   return <PortShift/>;
 return <>
   <nav className="public" aria-label="Разделы"><NavLink to="/" end>DevOps <b>Academy</b></NavLink>
     <NavLink to="/workshop">Маршрут</NavLink><NavLink to="/academy">Уроки</NavLink>
     <NavLink to="/labs">Лаборатории</NavLink><NavLink to="/career">Карьера</NavLink>
     <Account/>
   </nav>
   <main><Routes>
    <Route path="/" element={<Home/>}/>
    <Route path="/port-shift" element={<Home/>}/>
    <Route path="/workshop" element={<article className="reading panel"><p><Link to="/port-shift">NEXUS: From Zero · Первая смена у порта</Link></p><Link to="/workshop#junior-final">Выпускные работы Junior</Link><TopicList/><FinalAssignments pages/></article>}/>
    <Route path="/workshop/:id" element={<Topic/>}/>
    <Route path="/lesson/:id" element={<RouteLesson/>}/>
    <Route path="/academy" element={<Catalog/>}/>
    <Route path="/career" element={<article className="reading panel"><h1>Карьерный центр</h1><CareerSkills/><h2>Собеседование</h2><Link to="/labs#final-proof">Финал и портфель</Link><BlockProgress interview/></article>}/>
    <Route path="/labs" element={<Local/>}/>
    <Route path="*" element={<Link to="/">К началу</Link>}/>
   </Routes></main>
   <footer>DevOps Academy · NEXUS 42 · NEXUS P0<br/>Прогресс сохраняется в этом браузере. Очистка данных сайта удалит его.</footer>
 </>
}
void openProfile().then(()=>createRoot(document.getElementById("root")!).render(<QueryClientProvider client={client}><BrowserRouter basename="/DevOps"><App/></BrowserRouter></QueryClientProvider>));
