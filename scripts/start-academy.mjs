import {spawn,execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,openSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
process.chdir(root);
const bin=resolve(root,'.git/local/bin');
const env={...process.env,PATH:[bin,resolve(process.env.HOME,'.docker/bin'),'/Applications/Docker.app/Contents/Resources/bin',process.env.PATH].join(':')};
const npm=existsSync(resolve(bin,'npm'))?resolve(bin,'npm'):'npm';
async function probe(url){try{return await fetch(url,{signal:globalThis.AbortSignal.timeout(1000)})}catch{return null}}
function launch(command,args,label){
 mkdirSync('.local',{recursive:true});
 const log=openSync('.local/'+label+'.log','a');
 const child=spawn(command,args,{cwd:root,env,detached:true,stdio:['ignore',log,log]});
 child.on('error',e=>console.error(label,e.message));child.unref();
}
if(!existsSync('node_modules'))execFileSync(npm,['ci'],{env,stdio:'inherit'});
const existing=await probe('http://127.0.0.1:4174');
const url=existing?'http://127.0.0.1:4174':'http://127.0.0.1:4173';
if(!await probe(url))launch(npm,['run','dev'],'web');
const health=await probe('http://127.0.0.1:4318');
if(!health)launch(npm,['run','agent'],'agent');
let ready=false;
for(let i=0;i<30;i++){
 if(await probe(url)){ready=true;break}
 await new Promise(r=>setTimeout(r,500));
}
if(!ready){console.error('Не удалось запустить академию. Журнал .local/web.log');process.exitCode=1;}
else{execFileSync('open',[url]);console.log('Академия открыта. Код сопряжения лабораторий находится в .local/agent.log. Docker нужен только для практики.');}
