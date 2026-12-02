import {it,expect} from 'vitest';
import {achievements,unresolvedMistakes} from '../packages/domain/src/achievements';
import type {LearningEvent} from '../packages/domain/src';
const attempt=(id:string,correct:boolean,at:string):LearningEvent=>({id,type:'lab-checked',lessonId:'compose-foundations',assessmentId:'compose-release',correct,occurredAt:at,hintLevel:0,usedAI:false});
it('awards only passed evidence once and preserves the first earned date',()=>{
 const failed=attempt('a',false,'2026-12-01T10:00:00Z'),pass=attempt('b',true,'2026-12-02T10:00:00Z');
 expect(achievements([failed]).filter(a=>a.earnedAt)).toHaveLength(0);
 const awards=achievements([pass,failed,pass,attempt('c',true,'2026-12-03T10:00:00Z')]);
 expect(awards.filter(a=>a.earnedAt)).toHaveLength(2);
 expect(awards.find(a=>a.id==='proxy')?.earnedAt).toBe(pass.occurredAt);
});
it('tracks the latest task result and keeps a concurrent failure visible',()=>{
 const failed=attempt('a',false,'2026-12-01T10:00:00Z'),pass=attempt('b',true,'2026-12-02T10:00:00Z');
 expect(unresolvedMistakes([pass,failed])).toHaveLength(0);
 expect(unresolvedMistakes([pass,attempt('c',false,'2026-12-03T10:00:00Z')])).toHaveLength(1);
 expect(unresolvedMistakes([pass,{...failed,occurredAt:pass.occurredAt}])).toHaveLength(1);
});
