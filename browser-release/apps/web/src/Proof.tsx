import {useState} from "react";
import {useQuery,useQueryClient} from "@tanstack/react-query";
import blocks from "../../../content/first-job.json";
import names from "../../../content/lab-names.json";
export const labName = (id:string) => (names as Record<string,string>)[id] ?? id;
import {db} from "./storage";
const tasks=[...blocks.flatMap(b=>b.labs),"portfolio"];
const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
const decode=(s:string)=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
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
   return requested && tasks.includes(requested) ? requested : "compose-release";
 });
 const [pin,setPin]=useState("");
 const [msg,setMsg]=useState("");
 const client=useQueryClient();
 const {data:records=[],error}=useProofs();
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
   const {body,key,signature}=JSON.parse(await file.text());
   const [code,issued,digest]=JSON.parse(body);
   const started=Number(current.split(".")[2]);
   const pub=decode(key);
   if(code!==current||!code.startsWith(task+".")||!Number.isSafeInteger(issued)||issued<started||issued>Date.now()||Date.now()-started>86400000||!(/^[a-f0-9]{64}$/).test(digest))throw Error();
   const fp=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",pub))).slice(0,20);
   if(fp!==pin.trim())throw Error();
   const k=await crypto.subtle.importKey("spki",pub,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
   if(!await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},k,decode(signature),new TextEncoder().encode(body)))throw Error();
   await db.transaction("rw",db.settings,async()=>{
    if((await db.settings.get(id))?.value!==current || await db.settings.get("used:"+digest))throw Error();
    await db.settings.bulkPut([{id,value:"ok:"+issued},{id:"used:"+digest,value:true}]);
   });
   await reload();setPin("");setMsg("Проверка зачтена.");
  }catch{setMsg("Квитанция отклонена. Проверь задание, код, срок, отпечаток и повторное использование.")}
 }
 return <section className="proof">{junior?<><h2>Проверка · {junior.label}</h2>
 <p>Квитанция подтверждает технический результат. Она учитывается отдельно от 20 лабораторий. Объяснение решения остаётся за тобой.</p></>:<>
 <h2>Моя практика · {done.filter(r=>r.id!=="proof:portfolio").length} из 20</h2>
 <p>Личный учёт в этом профиле браузера. Подпись подтверждает локальную проверку, не независимую сертификацию.</p>

 <ul>{done.map(r=><li key={r.id}>{labName(r.id.slice(6))} · зачтено</li>)}</ul>
 <label>Задание <select style={{width:"100%"}} value={task} onChange={e=>{select(e.target.value);setMsg("");setPin("")}}>{tasks.map(t=><option key={t} value={t}>{labName(t)}</option>)}</select></label>{context?.(task)}
 <p>Для полной версии на Маке открой в Терминале папку <code>~/Projects/devops-academy-junior</code>. Если она установлена в другом месте, используй её путь. В ней должен быть файл <code>scripts/junior.sh</code>.</p>
 <details><summary>Если установлена прежняя версия без junior.sh</summary>
 <p>Для прежних лабораторий в настроенной папке используй прежние команды. В отдельных терминалах запусти сайт и агент. После проверки выполни последнюю команду в третьем терминале.</p>
 <pre>{'bash scripts/learn.sh\nPATH="$PWD/.git/local/bin:$PATH" npm run agent\nPATH="$PWD/.git/local/bin:$PATH" node scripts/academy-proof.mjs'}</pre>
 <p>Для девяти новых работ нужна полная локальная Academy с разделом «Практика Junior».</p>
 </details>
 </>}
 {error&&<p role="alert">Хранилище недоступно</p>}
 {current.startsWith("ok:")?<p>Результат сохранён. Повторный зачёт исключён.</p>:<>
 <button className="button primary" onClick={begin}>{current?"Заменить код":"Получить код попытки"}</button>
 {current&&<>
 <p>Код для этого браузера действует сутки. Смена кода отменит предыдущую попытку.</p><code id="challenge">{current}</code>
 {junior?<p>Выполни выбранную часть по локальному условию. После успешной проверки из той же папки на Маке запусти команду ниже. Когда программа попросит код, вставь код попытки из этой вкладки.</p>:<>
 <p>1. На Маке запусти Docker Desktop. В каталоге обновлённой локальной академии выполни в отдельных терминалах:</p>
 <pre>{"cd ~/Projects/devops-academy-junior\nbash scripts/junior.sh web"}</pre>
 <p>Во втором терминале запусти агент.</p>
 <pre>{"cd ~/Projects/devops-academy-junior\nbash scripts/junior.sh agent"}</pre>
 {task==="portfolio"?<p>2. В локальном практикуме открой «Финал и портфель». Собери свой проект. Для проверки запусти из корня полной Academy следующую команду с runId своей сборки. Здесь используй код Pages вместо локальной попытки.</p>:<p>2. Вручную открой http://127.0.0.1:4173/labs на Маке. Нажми «Открыть терминал и задание». Выбери «{labName(task)}», введи код сопряжения из терминала только в окне агента. Запусти стенд, выполни задание и нажми проверку. {task==="compose-release"&&"Восстанови ответ приложения через Nginx после ошибки 502."}</p>}
 {task==="portfolio"&&<><p>Если в новом терминале недоступна команда node, перед работой с портфелем подключи локальные инструменты в этой вкладке.</p>
 <pre>export PATH="$(git rev-parse --path-format=absolute --git-common-dir)/local/bin:$HOME/.docker/bin:$PATH"</pre>
 <pre>python3 labs/service-route/portfolio.py {current.split(".")[1]} RUN_ID</pre></>}
 <p>3. После успеха в новом терминале из корня академии запусти проверку. Вставь код попытки выше только в запрос программы.</p>
 </>}
 <pre>bash scripts/junior.sh proof</pre>
 <p>Вернись на Pages в этот профиль. Перенеси только созданный JSON по пути из терминала. На Mac открой выбор файла и нажми ⇧⌘G. Сначала введи отпечаток из терминала, затем выбери файл. Не передавай код сопряжения или журналы.</p>
 <label>Отпечаток из терминала <input autoComplete="off" value={pin} onChange={e=>setPin(e.target.value)}/></label>
 <label>Импорт квитанции <input type="file" accept=".json" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void accept(f)}}/></label>
 </>}</>}
 <p role="status">{msg}</p></section>
}
