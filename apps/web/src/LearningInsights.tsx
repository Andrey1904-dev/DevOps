import {Link} from 'react-router-dom';
import type {LearningEvent} from '../../../packages/domain/src';
import {achievements,unresolvedMistakes} from '../../../packages/domain/src/achievements';
export default function LearningInsights({events,lessons}:{events:LearningEvent[],lessons:{id:string,title:string}[]}){
 const awards=achievements(events),mistakes=unresolvedMistakes(events);
 return <><section className="panel"><h2>Работа над ошибками</h2>{mistakes.length?<><p>Последняя проверка этих задач не прошла. Разбери причину, затем повтори проверку.</p><ul>{mistakes.map(e=><li key={e.id}><Link to={e.type==='lab-checked'?'/labs':'/lesson/'+e.lessonId}>{lessons.find(l=>l.id===e.lessonId)?.title??e.assessmentId}</Link> · {e.assessmentId}</li>)}</ul></>:<p>В сохранённой истории нет задач с последней неуспешной проверкой.</p>}</section><section className="panel"><h2>Достижения NEXUS · {awards.filter(a=>a.earnedAt).length} / {awards.length}</h2><p>Открываются по результатам проверок. Дополнительные XP не начисляются.</p><div className="skill-grid">{awards.map(a=><article key={a.id}><h3>{a.title}</h3><p>{a.description}</p><p>{a.earnedAt?'Получено '+new Date(a.earnedAt).toLocaleDateString('ru-RU'):'Предстоит'}</p></article>)}</div></section></>;
}
