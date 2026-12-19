import {Account} from "./Account";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { db } from "./storage";
import { CourseEntry } from "./ServiceRoute";
import { hasDefense } from "../../../../apps/web/src/Defense";
import { Campaign, Context } from "../../../../packages/nexus-r1/Campaign";
import { derive, webEvidence } from "../../../../packages/nexus-r1/model";
import { useProofs } from "./Proof";
export {
  StoryLink,
  storyEnabled,
} from "../../../../packages/nexus-r1/Campaign";

function useProgress(phase?: number) {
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
    plain: false,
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
    <Campaign account={<Account/>} pages={true} p={p} entry={<CourseEntry cover />} />
  ) : (
    <p role="status">Читаем историю…</p>
  );
}
export function PortContext({
  topic,
  task,
  phase,
}: {
  topic?: string;
  task?: string | null;
  phase?: number;
}) {
  const { p, plain } = useProgress(phase);
  return p ? (
    <Context
      topic={topic}
      task={task}
      phase={phase}
      plain={plain}
      progress={p}
    />
  ) : null;
}
