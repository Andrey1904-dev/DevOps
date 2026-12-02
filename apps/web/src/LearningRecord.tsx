import {useState} from "react";
import {useQuery,useQueryClient} from "@tanstack/react-query";
import {db} from "./storage";
import type { LearningEvent } from "../../../packages/domain/src";
export function useSoloEvidence(){
  return useQuery({queryKey:["solo-evidence"],queryFn:async()=>new Set((await db.settings.where("id").startsWith("solo:").toArray()).filter(r=>r.value===true).map(r=>r.id.slice(5)))});
}
export function PracticeDiary({events}:{events:LearningEvent[]}) {
  const {data:solo}=useSoloEvidence(); const qc=useQueryClient();
  const [message,setMessage]=useState("");
  const passed=events.filter(e=>e.type==="lab-checked" && e.correct).sort((a,b)=>b.occurredAt.localeCompare(a.occurredAt));
  if(!passed.length)return null;
  return <details className="panel"><summary>Журнал самостоятельной практики · {passed.length}</summary><p>Отметь попытки, которые ты выполнил без подсказок, готового решения и ИИ. Состояние файлов уже проверил агент.</p>{passed.map(e=><label key={e.id}><input type="checkbox" checked={solo?.has(e.id)??false} onChange={async ev=>{try{await db.settings.put({id:"solo:"+e.id,value:ev.target.checked});await qc.invalidateQueries({queryKey:["solo-evidence"]});}catch{setMessage("Не удалось сохранить отметку")}}}/>{e.assessmentId} · {new Date(e.occurredAt).toLocaleString("ru")} {e.variantId && "· "+e.variantId}</label>)}<p aria-live="polite">{message}</p></details>;
}
