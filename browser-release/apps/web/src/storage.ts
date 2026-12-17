import Dexie, {type EntityTable} from "dexie";
class Academy extends Dexie {
  settings!: EntityTable<{id:string,value:unknown},"id">;
  events!: EntityTable<{assessmentId:string,correct:boolean,type:"quiz-submitted",lessonId:string,occurredAt:string},"assessmentId">;
  constructor(){
    super("devops-academy-pages-v1");
    this.version(1).stores({settings:"id",events:"assessmentId"});
  }
}
export const db = new Academy();
