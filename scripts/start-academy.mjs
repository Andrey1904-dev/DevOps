import {spawn,execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,openSync,closeSync,writeFileSync,readFileSync,unlinkSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
process.chdir(root);
const bin=resolve(root,'.git/local/bin');
const env={...process.env,PATH:[bin,resolve(process.env.HOME,'.docker/bin'),'/Applications/Docker.app/Contents/Resources/bin',process.env.PATH].join(':')};
const npm=existsSync(resolve(bin,'npm'))?resolve(bin,'npm'):'npm';
const node=existsSync(resolve(bin,'node'))?resolve(bin,'node'):process.execPath;
const managed='.local/desktop-processes.json';
mkdirSync('.local',{recursive:true});
function records(){try{return JSON.parse(readFileSync(managed,'utf8'))}catch{return []}}
async function probe(url,marker){try{const r=await fetch(url,{signal:globalThis.AbortSignal.timeout(1000)});return (await r.text()).includes(marker)}catch{return false}}
if(process.argv.includes('--stop')){
 for(const row of records()){
  try{
   const command=execFileSync('ps',['-p',String(row.pid),'-o','command='],{encoding:'utf8'});
   if(!command.includes(root)||!command.includes(row.script))throw Error('PID принадлежит другому процессу');
   process.kill(-row.pid,'SIGTERM');
  }catch(e){console.log('Остановка',row.pid,e.message)}
 }
 if(existsSync(managed))unlinkSync(managed);
 console.log('Завершены процессы, запущенные этим ярлыком. Ранее открытые серверы управляются из своих окон.');
}else{
 if(!existsSync('node_modules'))execFileSync(npm,['ci'],{env,stdio:'inherit'});
 const owned=records();
 function launch(script,args,label){
  const log=openSync('.local/'+label+'.log','a');
  const child=spawn(node,[resolve(root,script),...args],{cwd:root,env,detached:true,stdio:['ignore',log,log]});closeSync(log);
  child.on('error',e=>console.error(label,e.message));child.unref();
  if(child.pid){owned.push({pid:child.pid,script});writeFileSync(managed,JSON.stringify(owned));}
 }
 const marker='<title>DevOps';
 const port=process.env.ACADEMY_PORT || '4173';
 if(!/^\d{4,5}$/.test(port))throw Error('Некорректный порт');
 const alternate=!process.env.ACADEMY_PORT && await probe('http://127.0.0.1:4174',marker);
 const url=alternate?'http://127.0.0.1:4174':'http://127.0.0.1:'+port;
 if(!await probe(url,marker))launch('node_modules/vite/bin/vite.js',['--host','127.0.0.1','--port',port,'--strictPort',...(process.env.ACADEMY_PORT?['--bypass-lock']:[])],'web');
 if(!await probe('http://127.0.0.1:4318','локальная лаборатория'))launch('node_modules/tsx/dist/cli.mjs',['apps/lab-agent/src/server.ts'],'agent');
 let ready=false;
 for(let i=0;i<30;i++){
  if(await probe(url,marker)&&await probe('http://127.0.0.1:4318','локальная лаборатория')){ready=true;break}
  await new Promise(r=>setTimeout(r,500));
 }
 if(!ready){console.error('Не удалось запустить сайт или агент. Проверь .local/web.log и .local/agent.log');process.exitCode=1;}
 else{if(!process.argv.includes('--no-open'))execFileSync('open',[url]);console.log('Академия и агент готовы. Код сопряжения находится в .local/agent.log.');}
}
