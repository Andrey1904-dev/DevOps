import story from "./story.json";
export { story };
export type Chapter = (typeof story.chapters)[number];
export type Scene = Chapter["scenes"][number];
export type Line = Scene["lines"][number];
export const missions = story.chapters.flatMap((c) => c.missions);
export const scenes = [
  ...story.chapters.flatMap((c) => c.scenes),
  ...story.epilogue,
];
export const labsFor = (chapter: Chapter) =>
  story.labs.filter((l) => chapter.missions.some((m) => m.topic === l.topic));
export type Rows = { id: string; value: unknown }[];
export type LabEvent = {
  type: string;
  correct: boolean;
  assessmentId: string;
  lessonId: string;
  lessonVersion?: string;
  occurredAt: string;
};
type Evidence = {
  labs: Map<string, string>;
  portfolio: boolean;
  incident: boolean;
  defense: boolean;
};

export function localEvidence(
  settings: Rows,
  events: LabEvent[],
  lessonByLab: Record<string, string>,
  defense: boolean,
): Evidence {
  const labs = new Map<string, string>();
  for (const e of events) {
    if (
      e.type !== "lab-checked" ||
      !e.correct ||
      e.lessonVersion !== "1.0.0" ||
      lessonByLab[e.assessmentId] !== e.lessonId ||
      !Number.isFinite(Date.parse(e.occurredAt))
    )
      continue;
    if (
      Date.parse(labs.get(e.assessmentId) ?? "1970-01-01") <
      Date.parse(e.occurredAt)
    )
      labs.set(e.assessmentId, e.occurredAt);
  }
  const has = (id: string) =>
    settings.some(
      (r) =>
        r.id === "first-job:" + id &&
        typeof r.value === "string" &&
        /^passed-[a-f0-9]{64}$/.test(r.value),
    );
  return {
    labs,
    defense,
    portfolio: has("portfolio"),
    incident: has("incident-linux") || has("incident-local"),
  };
}
export function webEvidence(settings: Rows, defense: boolean): Evidence {
  const proof = (id: string) => {
    const value = settings.find((r) => r.id === "proof:" + id)?.value;
    return typeof value === "string" && /^ok:[0-9]{13}$/.test(value)
      ? new Date(Number(value.slice(3))).toISOString()
      : "";
  };
  const labs = new Map<string, string>();
  for (const { id } of story.labs) {
    const date = proof(id);
    if (date) labs.set(id, date);
  }
  return {
    labs,
    defense,
    portfolio: !!proof("portfolio"),
    incident: !!proof("jr-network") && !!proof("jr-infra"),
  };
}

// A bookmark, a quiz and a role are never evidence of a lab. Nothing is awarded here.
export function derive(settings: Rows, evidence: Evidence) {
  const { labs, portfolio, incident, defense } = evidence;
  const done = new Set(
    missions
      .filter((m) =>
        settings.some(
          (r) => r.id === "workshop:v1:" + m.topic && r.value === 4,
        ),
      )
      .map((m) => m.topic),
  );
  let level = 0;
  for (const c of story.chapters) {
    if (
      !c.missions.every((m) => done.has(m.topic)) ||
      !labsFor(c).every((l) => labs.has(l.id))
    )
      break;
    if (c.number === 7 && !(portfolio && incident && defense)) break;
    level = c.number;
  }
  const current = story.chapters[Math.min(level, 6)];
  const job = story.chapters[Math.min(level, 6) - 1];
  const open = (s: Scene) => {
    if (s.kind === "end") return level === 7;
    const c = story.chapters.find((ch) => ch.scenes.some((x) => x.id === s.id));
    if (!c) return false;
    if (s.kind === "start" || s.kind === "in" || s.id === "32-side")
      return level >= c.number - 1;
    return level >= c.number;
  };
  function outcome(topic: string) {
    if (
      !done.has(topic) ||
      story.labs.some((l) => l.topic === topic && !labs.has(l.id))
    )
      return "";
    if (topic === "handoff" && level !== 7) return "";
    return missions.find((m) => m.topic === topic)?.outcome ?? "";
  }
  return { ...evidence, level, done, job, current, open, outcome };
}
export type Progress = ReturnType<typeof derive>;

export const bookmarkKey = "nexus:from-zero:r1";
export const modeKey = "nexus:port-shift:mode";
export function readBookmark(value: string | null) {
  try {
    if (!value || value.length > 240) return;
    const obj = JSON.parse(value);
    if (
      obj?.version === 1 &&
      Object.keys(obj).length === 2 &&
      typeof obj.scene === "string"
    )
      return scenes.find((s) => s.id === obj.scene);
  } catch {
    /* Ignore damaged presentation data independently of the course. */
  }
}
