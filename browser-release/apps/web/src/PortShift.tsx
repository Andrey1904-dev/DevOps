import {Account} from "./Account";
import { useQuery } from "@tanstack/react-query";
import { Link,useLocation } from "react-router-dom";
import { db } from "./storage";
import { CourseEntry } from "./ServiceRoute";
import { hasDefense } from "../../../../apps/web/src/Defense";
import { Campaign } from "../../../../packages/nexus-r1/Campaign";
import { derive, webEvidence, story } from "../../../../packages/nexus-r1/model";
import { useProofs } from "./Proof";
export function NexusHeader(){
 return <header className="port-nav">
 <Link to="/" className="port-logo" aria-label="NEXUS · главная">NEXUS</Link>
 <nav aria-label="Разделы NEXUS">
 <Link to="/port-shift#map">Главы</Link><Link to="/academy">Уроки</Link>
 <Link to="/labs">Практика</Link><Link to="/port-shift#journal">Журнал</Link>
 <Account/></nav></header>
}

export function useProgress(phase?: number) {
  const location = useLocation();
  const history = useProofs();
  const saved = useQuery({
    queryKey: ["nexus-r1", location.key, phase],
    queryFn: () => db.settings.toArray(),
    gcTime: 0,
  });
  const settings = saved.data ?? [];
  const defense = hasDefense(
    settings.find((r) => r.id === "note:nexus-defense-v1")?.value,
  );
  const evidence = webEvidence(history.data ?? [], defense);
  return {
    error: saved.error || history.error,

    p: saved.data && history.data ? derive(settings, evidence) : undefined,
  };
}
export function PortShift() {
  const { p, error } = useProgress();
  if (error)
    return (
      <p role="alert">
        История недоступна. <a href="/DevOps/workshop/">Открыть маршрут</a>
      </p>
    );
  return p ? (
    <Campaign header={<NexusHeader/>} pages={true} p={p} entry={<CourseEntry cover progress={p} />} />
  ) : (
    <p role="status">Читаем историю…</p>
  );
}
export function PortContext({task}:{task:string}){
 const {p}=useProgress();
 const lab=story.labs.find(l=>l.id===task);
 if(!lab)return null;
 const mission=story.chapters.flatMap(c=>c.missions).find(m=>m.topic===lab.topic)!;
 const date=p?.labs.get(task);
 return <section className="brief">
 <h2>{lab.title}</h2><p>{lab.brief}</p>
 <p className="port-log" role="status">{!p?"Сверяем журнал…":date?"Зачтено · "+new Date(date).toLocaleString("ru-RU"):"Пока нет зачёта"}</p>
 <Link to={"/workshop/"+lab.topic}>← Вернуться в миссию «{mission.title}»</Link>
 </section>
}
