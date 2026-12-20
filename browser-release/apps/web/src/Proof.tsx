import {changed} from "./progress";
import {study} from "./telegram";
import {account} from "./session";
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
 const [task,select]=useState(()=>{
   if(junior)return junior.task;
   const requested=new URLSearchParams(location.search).get("task");
   return requested && tasks.includes(requested) ? requested : "first-day-files";
 });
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
 <label>Задание <select style={{width:"100%"}} value={task} onChange={e=>{select(e.target.value);setMsg("");setPin("")}}>{tasks.map(t=><option key={t} value={t}>{labName(t)}</option>)}</select></label>{context?.(task)}
 <p>Для полной версии на Маке открой в Терминале папку <code>~/Projects/devops-academy-junior</code>. Если она установлена в другом месте, используй её путь. В ней должен быть файл <code>scripts/junior.sh</code>.</p>
 {task==="first-day-files"&&<FilePreparation/>}
 <p>Сначала получи код попытки здесь. Оставь вкладку открытой. На Маке понадобятся Docker Desktop и полная Academy с подготовленными образами. Если их нет, продолжай браузерные миссии и вернись за зачётом позже.</p>
 <p>После проверки стенда верни сюда файл JSON и отпечаток из Терминала. Убедись, что в журнале появилась дата зачёта, и вернись по ссылке в миссию.</p>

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
 {junior?<p>Выполни выбранную часть по локальному условию. После успешной проверки из той же папки на Маке запусти команду ниже. Когда программа попросит код, вставь код попытки из этой вкладки.</p>:<>
 <p>1. На Маке запусти Docker Desktop. Открой приложение «Терминал» на Маке. В первой вкладке запусти сайт. Дождись локального адреса и не закрывай вкладку.</p>
 <pre>{"cd ~/Projects/devops-academy-junior\nbash scripts/junior.sh web"}</pre>
 <p>Во второй вкладке Терминала запусти агент — программу для проверки стенда. Он покажет адрес и код сопряжения.</p>
 <pre>{"cd ~/Projects/devops-academy-junior\nbash scripts/junior.sh agent"}</pre>
 {task==="portfolio"?<p>2. В локальном практикуме открой «Финал и портфель». Собери свой проект. Для проверки запусти из корня полной Academy следующую команду с runId своей сборки. Здесь используй код Pages вместо локальной попытки.</p>:<p>2. В браузере на Маке открой адрес из первой вкладки с добавлением /labs, обычно http://127.0.0.1:4173/labs. Нажми «Открыть терминал и задание». Выбери «{labName(task)}», введи код сопряжения из терминала только в окне агента. Запусти стенд, выполни задание и нажми проверку. {task==="compose-release"&&"Восстанови ответ приложения через Nginx после ошибки 502."}</p>}
 {task==="portfolio"&&<><p>Если в новом терминале недоступна команда node, перед работой с портфелем подключи локальные инструменты в этой вкладке.</p>
 <pre>export PATH="$(git rev-parse --path-format=absolute --git-common-dir)/local/bin:$HOME/.docker/bin:$PATH"</pre>
 <pre>python3 labs/service-route/portfolio.py {current.split(".")[1]} RUN_ID</pre></>}
 <p>3. Дождись успешной проверки. В третьей вкладке Терминала создай квитанцию. Вставь код попытки выше только в запрос программы.</p>
 </>}
 <pre>{"cd ~/Projects/devops-academy-junior\nbash scripts/junior.sh proof"}</pre>
 <p>Вернись на Pages в этот профиль. Перенеси только созданный JSON по пути из терминала. На Mac открой выбор файла и нажми ⇧⌘G. Сначала введи отпечаток из терминала, затем выбери файл. Не передавай код сопряжения или журналы.</p>
 <label>Отпечаток из терминала <input autoComplete="off" value={pin} onChange={e=>setPin(e.target.value)}/></label>
 <label>Импорт квитанции <input type="file" accept=".json" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void accept(f)}}/></label>
 </>}</>}
 <p role="status">{msg}</p>{!junior&&<>
 <details><summary>Справка для прежней установки без junior.sh</summary>
 <p>Для прежних лабораторий в настроенной папке используй прежние команды. В отдельных терминалах запусти сайт и агент. После проверки выполни последнюю команду в третьем терминале.</p>
 <pre>{'bash scripts/learn.sh\nPATH="$PWD/.git/local/bin:$PATH" npm run agent\nPATH="$PWD/.git/local/bin:$PATH" node scripts/academy-proof.mjs'}</pre>
 <p>Для девяти новых работ нужна полная локальная Academy с разделом «Практика Junior».</p>
 </details>
</>}</section>
}
