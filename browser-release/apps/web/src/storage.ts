import Dexie, { type EntityTable } from "dexie";
import { account, initialize } from "./session";
import { useProfileKeys } from "../../../../packages/nexus-r1/profileKeys";
const guest = "devops-academy-pages-v1";
export class Academy extends Dexie {
  settings!: EntityTable<{ id: string; value: unknown }, "id">;
  events!: EntityTable<
    {
      assessmentId: string;
      correct: boolean;
      type: "quiz-submitted";
      lessonId: string;
      occurredAt: string;
    },
    "assessmentId"
  >;
  constructor(uid?: string) {
    super(uid ? guest + ":" + uid : guest);
    this.version(1).stores({ settings: "id", events: "assessmentId" });
  }
}
export const guestDb = new Academy();
export let db = guestDb;
export async function openProfile() {
  await initialize();
  if (account) {
    db = new Academy(account.id);
    useProfileKeys(account.id);
  }
}
