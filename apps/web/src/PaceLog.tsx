import { useState } from "react";
import { useQuery,useQueryClient } from "@tanstack/react-query";
import { db } from "./storage";
import {paceRecord} from "./paceRecord";
export function usePace(){
 return useQuery({queryKey:["pace"],queryFn:async()=>(await db.settings.where("id").startsWith("pace:").toArray()).flatMap(r=>{const v=paceRecord.safeParse(r);return v.success?[v.data.value]:[]}).sort((a,b)=>a.completedAt.localeCompare(b.completedAt))});
}
export function PaceLog({completed}:{completed:{id:string,title:string,estimatedMinutes:number}[]}) {
 const qc=useQueryClient(),{data:obs=[]}=usePace();
 const remaining=completed.filter(l=>!obs.some(o=>o.taskId===l.id+":theory"));
 const [chosen,setChosen]=useState(""),[minutes,setMinutes]=useState(""),[msg,setMsg]=useState("");
 const lesson=remaining.find(l=>l.id===chosen)??remaining[0];
 return <section><h3>Фактическое время занятий</h3><p>Укажи минуты работы без перерывов по завершённым урокам. После трёх записей план скорректирует длительность следующих теоретических блоков. Записей: {obs.length}.</p>{lesson&&<form onSubmit={async e=>{e.preventDefault();try{const row=paceRecord.parse({id:"pace:"+lesson.id,value:{taskId:lesson.id+":theory",kind:"theory",estimatedMinutes:lesson.estimatedMinutes,actualMinutes:Number(minutes),completedAt:new Date().toISOString()}});await db.settings.put(row);await qc.invalidateQueries({queryKey:["pace"]});setMinutes("");setMsg("Время учтено в расписании");}catch{setMsg("Не удалось сохранить время")}}}><label>Завершённый урок<select value={lesson.id} onChange={e=>setChosen(e.target.value)}>{remaining.map(l=><option key={l.id} value={l.id}>{l.title}</option>)}</select></label><label>Фактические минуты<input required type="number" min="1" max="1440" value={minutes} onChange={e=>setMinutes(e.target.value)}/></label><button>Учесть время</button></form>}<p aria-live="polite">{msg}</p></section>
}
