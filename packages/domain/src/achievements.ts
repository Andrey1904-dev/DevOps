import {mergeEvents,type LearningEvent} from './index';
const definitions=[
 {id:'first-theory',title:'Первый разбор',description:'Дай первый правильный ответ в проверке понимания.',matches:(e:LearningEvent)=>e.type==='quiz-submitted'&&e.correct},
 {id:'first-practice',title:'Руки дошли до сервера',description:'Получи успешную объективную проверку лаборатории.',matches:(e:LearningEvent)=>e.type==='lab-checked'&&e.correct},
 {id:'recovery',title:'Копия пережила смену',description:'Восстанови данные в лаборатории backup-recovery.',matches:(e:LearningEvent)=>e.type==='lab-checked'&&e.correct&&e.assessmentId==='backup-recovery'},
 {id:'automation',title:'Меньше ручной рутины',description:'Пройди практический экзамен SQL и Python.',matches:(e:LearningEvent)=>e.type==='lab-checked'&&e.correct&&e.assessmentId==='automation-exam'},
 {id:'proxy',title:'502 отправлен в архив',description:'Восстанови ответ приложения через Nginx.',matches:(e:LearningEvent)=>e.type==='lab-checked'&&e.correct&&e.assessmentId==='compose-release'},
 {id:'configuration',title:'Повтор без сюрпризов',description:'Подтверди желаемое состояние и повтор Ansible без изменений.',matches:(e:LearningEvent)=>e.type==='lab-checked'&&e.correct&&e.assessmentId==='ansible-config'},
];
export function achievements(events:LearningEvent[]){
 const history=mergeEvents([],events).sort((a,b)=>Date.parse(a.occurredAt)-Date.parse(b.occurredAt)||a.id.localeCompare(b.id));
 return definitions.map(({matches,...entry})=>({...entry,earnedAt:history.find(matches)?.occurredAt??null}));
}
export function unresolvedMistakes(events:LearningEvent[]){
 const latest=new Map<string,LearningEvent>();
 for(const event of mergeEvents([],events)){
  const key=event.type+':'+event.lessonId+':'+event.assessmentId;
  const prior=latest.get(key);
  // In an equal-time tie retain failure so a concurrent success cannot hide it.
  if(!prior||Date.parse(event.occurredAt)>Date.parse(prior.occurredAt)||(Date.parse(event.occurredAt)===Date.parse(prior.occurredAt)&&!event.correct))latest.set(key,event);
 }
 return [...latest.values()].filter(e=>!e.correct).sort((a,b)=>Date.parse(b.occurredAt)-Date.parse(a.occurredAt));
}
