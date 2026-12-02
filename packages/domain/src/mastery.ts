import type { LearningEvent } from "./index";
export const recheckInterval = 24 * 60 * 60 * 1000;
export function skillEvidence(lessonId:string, events:LearningEvent[], solo:ReadonlySet<string>, theory:boolean) {
  const passed=events.filter(e=>e.lessonId===lessonId && e.type==="lab-checked" && e.correct);
  const individual=passed.filter(e=>solo.has(e.id));
  const distinct=individual.some(a=>individual.some(b=>a.assessmentId===b.assessmentId && a.variantId && b.variantId && a.variantId!==b.variantId && Date.parse(b.occurredAt)-Date.parse(a.occurredAt)>=recheckInterval));
  return {practical:passed.length>0,solo:individual.length>0,confirmed:theory && distinct};
}
