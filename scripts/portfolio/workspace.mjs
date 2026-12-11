import {mkdir,cp,lstat,readdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const directory=resolve(process.argv[3]||join(root,'.local/portfolio/nexus-production-release'));
const action=process.argv[2];
if(action==='create'){
 await mkdir(dirname(directory),{recursive:true});
 // Refuse existing targets: never replace learner work.
 try{await lstat(directory);throw Error('Каталог уже существует. Выбери новый путь или продолжи существующий проект.')}catch(e){if(e.code!=='ENOENT')throw e}
 await cp(join(root,'labs/portfolio/starter'),directory,{recursive:true,errorOnExist:true,force:false});
 console.log('Создан проект:',directory);
 console.log('Git, Dockerfile, тесты, CI, Compose и Nginx подготовь самостоятельно.');
}else if(action==='export'){
 const destination=resolve(process.argv[4]||directory+'-export');
 try{await lstat(destination);throw Error('Каталог экспорта уже существует')}catch(e){if(e.code!=='ENOENT')throw e}
 const allowed=new Set(['app.py','tests.py','Dockerfile','compose.yaml','nginx.conf','ci.json','README.md','.gitignore']);
 const files=await readdir(directory);
 const selected=[];
 for(const name of files){
  if(!allowed.has(name))continue;
  const path=join(directory,name),info=await lstat(path);
  if(!info.isFile()||info.isSymbolicLink()||info.size>1024*1024)throw Error('Неподдерживаемый файл: '+name);
  const text=await readFile(path,'utf8');
  if(/-----BEGIN .*PRIVATE KEY-----|sb_secret_|service_role|ghp_[A-Za-z0-9]{20,}|AKIA[A-Z0-9]{16}/.test(text))throw Error('Возможный секрет в '+name);
  selected.push([name,text]);
 }
 if(!selected.some(([name])=>name==='README.md'))throw Error('Нужен README');
 // Reconstruct committed history without copying hooks/config or untracked secrets.
 const tracked=execFileSync('git',['-C',directory,'ls-files'],{encoding:'utf8'}).trim().split('\n');
 if(tracked.some(name=>!allowed.has(name)))throw Error('История содержит файлы вне экспортного allowlist. Экспорт исходников сохранён, Git bundle не создан.');
 const history=execFileSync('git',['-C',directory,'rev-list','--all','--objects'],{encoding:'utf8'});
 for(const line of history.split('\n')){
  const space=line.indexOf(' ');if(space<0)continue;
  const name=line.slice(space+1);if(!name)continue;if(!allowed.has(name))throw Error('История содержит непредусмотренный файл: '+name);
  const body=execFileSync('git',['-C',directory,'cat-file','-p',line.slice(0,space)],{encoding:'utf8',maxBuffer:2*1024*1024});
  if(/-----BEGIN .*PRIVATE KEY-----|sb_secret_|service_role|ghp_[A-Za-z0-9]{20,}|AKIA[A-Z0-9]{16}/.test(body))throw Error('В истории найден возможный секрет');
 }
 await mkdir(destination);
 for(const [name,text]of selected)await writeFile(join(destination,name),text,{flag:'wx'});
 execFileSync('git',['-C',directory,'bundle','create',join(destination,'history.bundle'),'--all']);
 console.log('Экспорт создан:',destination,'\nПроверь его вручную перед самостоятельной публикацией. Секреты всех возможных форматов автоматически распознать нельзя.');
}else throw Error('Используй create [directory] или export directory [destination]');
