import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const exec=promisify(execFile);
const folder=fileURLToPath(new URL('../../../labs/compose/',import.meta.url));
const project='devops-academy-compose-release';
const services=['app','proxy','registry'];
const docker=(args:string[])=>exec('docker',args,{timeout:90000,maxBuffer:65536});
async function owned(){
 const networks=await docker(['network','ls','-q','--filter','name=^'+project+'_lab$']);
 if(networks.stdout.trim()){const net=await docker(['network','inspect','--format','{{index .Labels "devops-academy.lab"}}',project+'_lab']);
 if(net.stdout.trim()!=='compose-release')throw Error('Compose сеть принадлежит другому владельцу');}
 for(const service of services){
  const existing=await docker(['ps','-aq','--filter','name=^/'+project+'-'+service+'-1$']);
  if(!existing.stdout.trim())continue;
  const {stdout}=await docker(['inspect','--format','{{index .Config.Labels "devops-academy.lab"}}',project+'-'+service+'-1']);
  if(stdout.trim()!=='compose-release')throw Error('Compose имя занято чужим контейнером');
 }
}
async function compose(args:string[],expires:number){
 return exec('docker',['compose','-f',folder+'compose.yaml','-f',folder+'lab.yaml','-p',project,...args],{env:{...process.env,REGISTRY_IMAGE:readFileSync(folder+'registry-image.txt','utf8').trim(),LAB_ID:'compose-release',LAB_EXPIRES:String(expires),RELEASE:'v1'},timeout:90000,maxBuffer:65536});
}
export async function composeLab(action:'start'|'stop'|'reset'|'check',expires:number){
 if(action==='start'){
  // Refuse existing names, including owned state; reset is the explicit destructive path.
  for(const service of services){const r=await docker(['ps','-aq','--filter','name=^/'+project+'-'+service+'-1$']);if(r.stdout.trim())throw Error('Стенд уже существует. Используй сброс или завершение');}
  const networks=await docker(['network','ls','-q','--filter','name=^'+project+'_lab$']);
  if(networks.stdout.trim())throw Error('Сеть стенда уже существует, требуется штатное завершение');
  try{await compose(['up','-d','--wait','--wait-timeout','60'],expires);}catch(error){try{await owned();await compose(['down'],expires);}catch{/* preserve unexpected ownership */}throw error;}
  return 'started';
 }
 await owned();
 if(action==='stop'||action==='reset'){
  await compose(['down'],expires);
  if(action==='reset')return composeLab('start',expires);
  return 'stopped';
 }
 let stdout:string;
 try{({stdout}=await docker(['exec',project+'-proxy-1','curl','-fsS','http://127.0.0.1:8081/health']));}
 catch(error){if((error as {code?:number}).code===22)throw {code:1,stdout:'ACADEMY_CHECK_FAILED: Proxy вернул HTTP-ошибку. Проверь upstream и reload.',stderr:''};throw error;}
 if(stdout!=='v1\n')throw {code:1,stdout:'ACADEMY_CHECK_FAILED: Не восстановлен ответ v1 через proxy',stderr:''};
 const r=await docker(['exec',project+'-proxy-1','curl','-fsS','http://registry:5000/v2/']);
 if(r.stdout.trim()!=='{}')throw Error('Registry недоступен');
 return 'Nginx проксирует живое приложение, Registry отвечает.';
}
