import {chromium} from "@playwright/test";
import assert from "node:assert/strict";
if(!process.env.ACADEMY_LOGIN || !process.env.ACADEMY_PASSWORD) throw Error("Set ACADEMY_LOGIN and ACADEMY_PASSWORD");
const browser=await chromium.launch();
const base=process.env.ACADEMY_BASE_URL||"http://127.0.0.1:4174";
const contexts=[];
let owner, clientPage;
async function moduleCall(p,fn,arg){return p.evaluate(async ({fn,arg})=>{
 const sync=await import("/src/backupSync.ts");
 const store=await import("/src/storage.ts");
 sync.startBackups(); await sync.cloud.auth.getSession(); await new Promise(r=>setTimeout(r,150));
 return (new Function("sync","store","arg","return ("+fn+")(sync,store,arg)"))(sync,store,arg);
},{fn:fn.toString(),arg})}
async function fresh(){
 const c=await browser.newContext();contexts.push(c);const p=await c.newPage();await p.goto(base+"/settings");
 await moduleCall(p,async(s,_d,arg)=>{s.startBackups();const r=await s.cloud.auth.signInWithPassword({email:arg.login+"@academy.invalid",password:arg.password});if(r.error)throw Error(r.error.message);},{login:process.env.ACADEMY_LOGIN,password:process.env.ACADEMY_PASSWORD});
 return p;
}
async function cloudRow(p){return moduleCall(p,async(s)=>{const {data:{user}}=await s.cloud.auth.getUser();const r=await s.cloud.from("academy_backups").select("*").eq("user_id",user.id).maybeSingle();if(r.error)throw Error(r.error.message);return r.data})}
async function save(p){return moduleCall(p,async(s)=>{await s.syncNow();return s.backupStatus()})}
async function event(p,id){return moduleCall(p,async(_s,d,id)=>d.db.events.put({id,type:"quiz-submitted",lessonId:"it-basics",assessmentId:"it-basics-check-1",occurredAt:new Date().toISOString(),correct:false,hintLevel:0,usedAI:false}),id)}
const prefix="cloud-e2e-"+crypto.randomUUID();
try{
 clientPage=await fresh();
 owner=await moduleCall(clientPage,async(s)=>(await s.cloud.auth.getUser()).data.user.id);
 await event(clientPage,prefix+"-online");await save(clientPage);
 assert((await cloudRow(clientPage)).snapshot.events.some(e=>e.id===prefix+"-online"));
 await contexts[0].setOffline(true);await event(clientPage,prefix+"-offline");await assert.rejects(()=>save(clientPage));
 await contexts[0].setOffline(false);
 await clientPage.waitForTimeout(3500);
 assert((await cloudRow(clientPage)).snapshot.events.some(e=>e.id===prefix+"-offline"));
 const tab=await contexts[0].newPage();await tab.goto(base+"/settings");
 await event(tab,prefix+"-tab");await Promise.all([save(tab),save(clientPage)]);
 assert((await cloudRow(clientPage)).snapshot.events.some(e=>e.id===prefix+"-tab"));
 const remote=await fresh();await moduleCall(remote,async(s)=>s.syncNow(true));
 await event(remote,prefix+"-remote");await save(remote);
 await event(clientPage,prefix+"-conflict");
 assert.match(await save(clientPage),/другая версия/);
 const protectedRow=await cloudRow(remote);
 assert(protectedRow.snapshot.events.some(e=>e.id===prefix+"-remote"));
 await moduleCall(clientPage,async(s)=>s.syncNow(true));
 const merged=await cloudRow(clientPage);
 for(const id of ["online","offline","tab","remote","conflict"])assert(merged.snapshot.events.some(e=>e.id===prefix+"-"+id));

 console.log("PASS real Supabase: first login, auto reconnect, two tabs, revision conflict, union restore");
}finally{
 // Restore only the exact revision written by this test; protect concurrent user changes.
 if(clientPage&&owner) await moduleCall(clientPage,async(s,_d,a)=>{
 const table=s.cloud.from("academy_backups");
 const row=await table.select("saved_at,snapshot").eq("user_id",a.owner).single();
 if(row.error)return;
 const snapshot=row.data.snapshot;
 snapshot.events=snapshot.events.filter(e=>!e.id.startsWith(a.prefix));
 const r=await table.update({snapshot,saved_at:new Date().toISOString()}).eq("user_id",a.owner).eq("saved_at",row.data.saved_at);
 if(r.error)throw Error(r.error.message);
 },{owner,prefix});
 await browser.close();
}
