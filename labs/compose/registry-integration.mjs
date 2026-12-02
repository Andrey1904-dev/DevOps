import {execFileSync as exec} from 'node:child_process';
import {readFileSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const project='academy-registry-'+process.pid;
const image='devops-academy-registry-test:'+randomUUID();
const env={...process.env,REGISTRY_IMAGE:readFileSync(new URL('./registry-image.txt',import.meta.url),'utf8').trim()};
const file=new URL('./compose.yaml',import.meta.url).pathname;
const docker=(args)=>exec('docker',args,{env,encoding:'utf8',stdio:['ignore','pipe','pipe']});
const compose=(args)=>docker(['compose','-f',file,'-p',project,...args]);
const directory=mkdtempSync(join(tmpdir(),'academy-registry-'));
let loaded=false;
try{
 compose(['up','-d','--wait','--wait-timeout','60']);
 const digest=compose(['exec','-T','proxy','python3','/opt/academy/registry-roundtrip.py',image]).trim();
 assert.match(digest,/^sha256:[0-9a-f]{64}$/);
 const archive=exec('docker',['compose','-f',file,'-p',project,'exec','-T','proxy','cat','/tmp/registry-image.tar'],{env,encoding:null,maxBuffer:16*1024*1024});
 writeFileSync(join(directory,'image.tar'),archive);
 docker(['load','-i',join(directory,'image.tar')]);loaded=true;
 assert.equal(docker(['run','--rm','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--user','1000:1000','--memory','64m','--pids-limit','8',image]).trim(),'NEXUS image accepted');
 console.log('PASS real OCI image config/layer/manifest push and digest pull, Docker load and isolated ARM64 execution');
}finally{
 try{compose(['down','--remove-orphans'])}finally{if(loaded)docker(['image','rm',image]);rmSync(directory,{recursive:true,force:true})}
}
