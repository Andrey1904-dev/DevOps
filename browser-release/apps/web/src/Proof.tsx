import {changed} from "./progress";
import {study} from "./telegram";
import {account} from "./session";
import {Link, useNavigate} from "react-router-dom";
import lessons from "../../../content/lessons/index.json";
import {useState} from "react";
import {useQuery,useQueryClient} from "@tanstack/react-query";
import blocks from "../../../content/first-job.json";
import names from "../../../content/lab-names.json";
export const labName = (id:string) => (names as Record<string,string>)[id] ?? id;
import { FilePreparation } from "./ServiceRoute";
import {db} from "./storage";
const tasks=[...blocks.flatMap(b=>b.labs),"portfolio"];
const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
import {accept as verifyReceipt} from "./receipts";
export function useProofs(){
 return useQuery({queryKey:["proofs"],queryFn:()=>db.settings.where('id').startsWith('proof:').toArray()});
}
export function Practice({ids}:{ids:string[]}){
 const {data,error}=useProofs();
 if(error)return <span role="alert">Не удалось прочитать результаты практики.</span>;
 return <>{ids.filter(id=>data?.some(r=>r.id==="proof:"+id && String(r.value).startsWith("ok:"))).map(id=>
  <strong key={id}> · Практика зачтена — {labName(id)}</strong>)}</>;
}
export function Proof({junior,context}:{context?:(task:string)=>React.ReactNode;junior?:{task:string;label:string}}){
 const navigate=useNavigate();
 const task=(()=>{
   if(junior)return junior.task;
   const requested=new URLSearchParams(location.search).get("task");
   return requested && tasks.includes(requested) ? requested : "first-day-files";
 })();
 const [pin,setPin]=useState("");
 const [msg,setMsg]=useState("");
 const client=useQueryClient();
 const {data:records=[],error}=useProofs();
 const pending=useQuery({queryKey:["pending-receipt",task],queryFn:async()=> (await db.settings.get("pending-receipt:"+task))?.value??null});
 const id="proof:"+task;
 const current=String(records.find(r=>r.id===id)?.value??"");
 const done=records.filter(r=>tasks.includes(r.id.slice(6)) && String(r.value).startsWith("ok:"));
 const reload=()=>client.invalidateQueries({queryKey:["proofs"]});
 async function begin(){
  try{
   const code=task+"."+hex(crypto.getRandomValues(new Uint8Array(16)))+"."+Date.now();
   await db.transaction("rw",db.settings,async()=>{
    if(String((await db.settings.get(id))?.value??"")!==current)throw Error();
    await db.settings.put({id,value:code});
   });
   setMsg("");setPin("");await reload();
  }catch{setMsg("Перезагрузи страницу и проверь доступ к хранилищу.")}
 }
 async function accept(file:File){
  try{
   if(file.size>2048||!current||current.startsWith("ok:"))throw Error();
   const owner=account?.id;
   await verifyReceipt(task,JSON.parse(await file.text()),pin,current);
   changed();void study(owner);
   await reload();setPin("");setMsg("Проверка зачтена. Для переноса на другое устройство сохрани отпечаток отдельно от квитанции.");
  }catch{setMsg("Квитанция отклонена. Проверь задание, код, срок, отпечаток и повторное использование.")}
 }
 return <section className="proof">{junior?<><h2>Проверка · {junior.label}</h2>
 <p>Квитанция подтверждает технический результат. Она учитывается отдельно от 20 лабораторий. Объяснение решения остаётся за тобой.</p></>:<>
 <h2>Моя практика · {done.filter(r=>r.id!=="proof:portfolio").length} из 20</h2>
 <p>Личный учёт в этом профиле браузера. Подпись подтверждает локальную проверку, не независимую сертификацию.</p>

 <ul>{done.map(r=><li key={r.id}>{labName(r.id.slice(6))} · зачтено</li>)}</ul>
 <label>Задание <select style={{width:"100%"}} value={task} onChange={e=>navigate("/labs?task="+e.target.value)}>{tasks.map(t=><option key={t} value={t}>{labName(t)}</option>)}</select></label>{context?.(task)}
 {task==="first-day-files"?<FilePreparation/>:lessons.filter(l=>l.labIds.includes(task)).map(l=>
   <p key={l.id}>Перед запуском повтори <Link to={"/lesson/"+l.id}>{l.title}</Link>. В локальной Academy тот же урок содержит развёрнутую практику.</p>)}
 <p>Сначала подготовь среду по инструкции выше. Получи код попытки до проверки и оставь эту вкладку открытой. Код сопряжения от агента понадобится только в его локальном окне.</p>
 </>}
 {error&&<p role="alert">Хранилище недоступно</p>}
 {current.startsWith("ok:")?<p>Результат сохранён. Повторный зачёт исключён.</p>:<>
 {!current&&!!pending.data&&<form onSubmit={async e=>{
 e.preventDefault();
 try{await verifyReceipt(task,pending.data,pin,null);changed();setPin("");await reload();setMsg("Подпись проверена. Практика зачтена.")}
 catch{setMsg("Не удалось подтвердить подпись. Проверь отпечаток.")}}}>
 <label>Для проверки квитанции из аккаунта введи отпечаток из Терминала<input value={pin} onChange={e=>setPin(e.target.value)} required pattern="[0-9a-f]{20}"/></label>
 <button>Проверить подпись</button></form>}
 <button className="button primary" onClick={begin}>{current?"Заменить код":"Получить код попытки"}</button>
 {current&&<>
 <p>Код для этого браузера действует сутки. Смена кода отменит предыдущую попытку.</p><code id="challenge">{current}</code>
 {junior?<>
 <p>Только для отдельной полной установки с файлом scripts/junior.sh. После успешной проверки выбранной части выполни в Bash из корня той же установки и введи код попытки по запросу.</p>
 <pre>bash scripts/junior.sh proof</pre>
 </>:<>
 <p>В Windows открой Bash в Ubuntu (WSL2), на Mac — Терминал. Все команды ниже запускай из корня своей копии Academy.</p>
 {task==="portfolio"?<>
 <p>Подготовь проект по labs/portfolio/LOCAL.md. Подставь идентификатор своей сборки вместо RUN_ID. Для этой проверки используй попытку Pages.</p>
 <pre>python3 labs/service-route/portfolio.py {current.split(".")[1]} RUN_ID</pre>
 </>:<>
 <p>1. Запусти Docker Desktop. Если сайт и агент ещё не работают, запусти их в двух отдельных вкладках терминала и оставь обе открытыми.</p>
 <pre>npm run dev</pre><pre>npm run agent</pre>
 <p>2. В браузере на этом компьютере открой <code>http://127.0.0.1:4173/labs</code>. Нажми «Открыть терминал и задание». Выбери «{labName(task)}» в агенте и введи его код сопряжения. Нажми «Создать лабораторию», затем «Подключить терминал». Выполни задание в контейнере и нажми «Проверить результат».</p>
 </>}
 <p>После успешной проверки в отдельной вкладке терминала создай квитанцию. Вставь код попытки целиком только в запрос программы.</p>
 <pre>node scripts/academy-proof.mjs</pre>
 </>}
 <p>Вернись сюда. Сначала введи отпечаток из терминала, затем выбери созданный файл academy-…json в папке .local. В Ubuntu команда <code>explorer.exe .local</code> откроет её в Проводнике Windows. На Mac нажми ⇧⌘G в выборе файла и укажи путь. Не загружай журнал или экспорт агента. После импорта проверь дату зачёта.</p>
 <label>Отпечаток из терминала <input autoComplete="off" value={pin} onChange={e=>setPin(e.target.value)}/></label>
 <label>Импорт квитанции <input type="file" accept=".json" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void accept(f)}}/></label>
 </>}</>}
 <p role="status">{msg}</p></section>
}
