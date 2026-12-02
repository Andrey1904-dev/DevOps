import {execFileSync as exec} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const env={...process.env,REGISTRY_IMAGE:readFileSync(new URL('./registry-image.txt',import.meta.url),'utf8').trim()};
const project='academy-compose-test-'+process.pid;
const file=new URL('./compose.yaml',import.meta.url).pathname;
const compose=(args,options={})=>exec('docker',['compose','-f',file,'-p',project,...args],{env,encoding:'utf8',stdio:['pipe','pipe','pipe'],...options});
try{
 for(const release of ['v1','v2','v1']){
  env.RELEASE=release;
  compose(['up','-d','--wait','--wait-timeout','60','--force-recreate']);
  assert.equal(compose(['exec','-T','proxy','curl','-fsS','http://127.0.0.1:8081/health']).trim(),release);
 }
 const payload='NEXUS registry blob\n';
 const digest='sha256:'+createHash('sha256').update(payload).digest('hex');
 const headers=compose(['exec','-T','proxy','curl','-fsS','-D','-','-o','/dev/null','-X','POST','http://registry:5000/v2/nexus/blobs/uploads/']);
 const location=headers.match(/^Location: (.+)\r?$/mi)?.[1].trim();
 assert(location?.startsWith('http://registry:5000/'));
 compose(['exec','-T','proxy','curl','-fsS','-X','PUT','-H','Content-Type: application/octet-stream','--data-binary','@-',location+'&digest='+digest],{input:payload});
 assert.equal(compose(['exec','-T','proxy','curl','-fsS','http://registry:5000/v2/nexus/blobs/'+digest]),payload);
 const ids=compose(['ps','-q']).trim().split('\n');
 for(const id of ids){
  const info=JSON.parse(exec('docker',['inspect',id],{encoding:'utf8'}))[0];
  assert(info.HostConfig.ReadonlyRootfs);
  assert(!info.HostConfig.Privileged);
  assert.deepEqual(info.HostConfig.PortBindings,{});
  assert(!info.Mounts.some(m=>m.Type==='bind'));
 }
 console.log('PASS real Compose, healthchecks, Nginx proxy, v1→v2→v1 rollback, Registry blob upload/read and isolation');
}finally{compose(['down','--remove-orphans']);}
