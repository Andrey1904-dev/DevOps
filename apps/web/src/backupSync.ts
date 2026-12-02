import { createClient } from "@supabase/supabase-js";
import { liveQuery } from "dexie";
import { exportData, importData } from "./storage";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const cloud = url && key ? createClient(url, key) : null;
const delay = 2500;
let timer: ReturnType<typeof setTimeout>;
let currentUser: string | null = null;
let subscription: { unsubscribe(): void } | undefined;
let status = "Для облачной копии войди в аккаунт";
const listeners = new Set<() => void>();
export const subscribeStatus = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
export const backupStatus = () => status;
function report(text: string) {
  status = text;
  listeners.forEach(listener => listener());
}
function cursorKey(user: string) { return "academy:backup:"+user; }
type Cursor = { revision: string; digest: string };
function readCursor(user: string): Cursor | null {
  try { return JSON.parse(localStorage.getItem(cursorKey(user)) || "null"); }
  catch { return null; }
}
async function fingerprint(snapshot: Awaited<ReturnType<typeof exportData>>) {
  const bytes = new TextEncoder().encode(JSON.stringify([snapshot.events,snapshot.settings,snapshot.reviews]));
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)), n=>n.toString(16).padStart(2,"0")).join("");
}
async function transfer(user:string, restore:boolean) {
  if (!cloud || currentUser!==user) throw Error("Войди в аккаунт");
  const table = cloud.from("academy_backups");
  if (restore) {
    const {data,error} = await table.select("snapshot,saved_at").eq("user_id",user).single();
    if(error) throw error;
    if(currentUser!==user) return;
    await importData(data.snapshot);
    localStorage.setItem(cursorKey(user),JSON.stringify({revision:data.saved_at,digest:""}));
  }
  // A fresh tab must reconcile an existing remote snapshot before its first upload.
  const known = readCursor(user);
  if (!restore && !known) {
    const {data,error}=await table.select("snapshot,saved_at").eq("user_id",user).maybeSingle();
    if(error) throw error;
    if(data){
      await importData(data.snapshot);
      localStorage.setItem(cursorKey(user),JSON.stringify({revision:data.saved_at,digest:""}));
    }
  }
  const snapshot = await exportData();
  const digest = await fingerprint(snapshot);
  const cursor = readCursor(user);
  if(currentUser!==user) return;
  if(cursor?.digest===digest){report("Облачная копия актуальна");return;}
  if(!navigator.onLine) throw Error("Без сети. Изменения сохранены на Mac");
  const row = {user_id:user, snapshot, saved_at:new Date().toISOString()};
  const response = cursor
    ? await table.update(row).eq("user_id",user).eq("saved_at",cursor.revision).select("saved_at").maybeSingle()
    : await table.insert(row).select("saved_at").maybeSingle();
  if(response.error?.code==="23505" || (!response.error && !response.data)) {
    report("В облаке есть другая версия. Восстанови копию, чтобы объединить данные.");
    return;
  }
  if(response.error) throw response.error;
  localStorage.setItem(cursorKey(user),JSON.stringify({revision:response.data!.saved_at,digest}));
  report("Облачная копия актуальна");
}
export async function syncNow(restore=false) {
  const user=currentUser;
  if(!user) throw Error("Войди в аккаунт");
  // Serialize tabs so the revision and the snapshot always move together.
  await navigator.locks.request(cursorKey(user),()=>transfer(user,restore));
}
function schedule(wait=delay) {
  clearTimeout(timer);
  if(!currentUser) return;
  timer=setTimeout(()=>{void syncNow().catch(()=>{
    report(navigator.onLine?"Сохранено на Mac. Повтор отправки через минуту":"Без сети. Изменения сохранены на Mac");
    if(navigator.onLine) schedule(60_000);
  })},wait);
}
let started=false;
export function startBackups() {
  if(!cloud || started) return;
  started=true;
  cloud.auth.onAuthStateChange((_event,session)=>{
    const user=session?.user.id??null;
    if(user===currentUser)return;
    clearTimeout(timer);subscription?.unsubscribe();currentUser=user;
    if(!user){report("Для облачной копии войди в аккаунт");return;}
    report("Автоматическое резервирование включено");
    subscription=liveQuery(exportData).subscribe({next:()=>schedule(),error:()=>report("Не удалось прочитать локальный прогресс")});
  });
  window.addEventListener("online",()=>schedule(0));
}
