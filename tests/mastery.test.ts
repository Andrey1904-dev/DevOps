import {it,expect} from "vitest";
import {skillEvidence} from "../packages/domain/src/mastery";
import type {LearningEvent} from "../packages/domain/src";
it("requires theory, personal attestations, distinct variants and a delayed pass",()=>{
 const a:LearningEvent={id:"a",type:"lab-checked",lessonId:"linux-final-exam",assessmentId:"linux-final-exam",correct:true,occurredAt:"2026-12-01T10:00:00Z",hintLevel:0,usedAI:false,variantId:"garage"};
 const b={...a,id:"b",variantId:"dispatch",occurredAt:"2026-12-02T10:00:00Z"};
 const check=(e:LearningEvent[],solo=["a","b"],theory=true)=>skillEvidence(a.lessonId,e,new Set(solo),theory).confirmed;
 expect(check([a,b])).toBe(true);expect(check([a,b],["b"])).toBe(false);expect(check([a,b],undefined,false)).toBe(false);expect(check([a,{...b,variantId:a.variantId}])).toBe(false);expect(check([a,{...b,occurredAt:a.occurredAt}])).toBe(false);
});

it('credits a published release only once even with new attempt IDs',async()=>{
 const {deriveProgress}=await import('../packages/domain/src');
 const first:LearningEvent={id:'publish-a',type:'lab-checked',lessonId:'registry-release-lab',assessmentId:'release-publish',correct:true,occurredAt:'2026-12-01T10:00:00Z',hintLevel:0,usedAI:false,variantId:'sha256:'+'a'.repeat(64)};
 expect(deriveProgress([first,{...first,id:'publish-b',variantId:'sha256:'+'b'.repeat(64)}]).xp).toBe(40);
 expect(deriveProgress([{...first,correct:false}]).xp).toBe(0);
});
