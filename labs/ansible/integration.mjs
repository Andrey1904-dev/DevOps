import {execFileSync as exec} from 'node:child_process';
import assert from 'node:assert/strict';
const name='academy-ansible-test-'+process.pid;
const docker=(...args)=>exec('docker',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']});
docker('run','-d','--name',name,'--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--user','1000:1000','--memory','256m','--pids-limit','64','--tmpfs','/workspace:rw,noexec,nosuid,size=33554432,uid=1000,gid=1000','devops-academy-ansible:1');
try{
 docker('exec',name,'/opt/academy/ready.sh');
 const apply=()=>docker('exec',name,'ansible-playbook','-i','localhost,','/opt/ansible/site.yml');
 assert.match(apply(),/changed=2/);
 assert.match(apply(),/changed=0/);
 assert.equal(docker('exec',name,'cat','/workspace/shift/service.conf'),'site=garage\nport=8080\n');
 assert.equal(docker('exec',name,'stat','-c','%a','/workspace/shift/service.conf').trim(),'640');
 docker('exec',name,'sh','-c','echo damaged > /workspace/shift/service.conf');
 assert.match(apply(),/changed=1/);
 console.log('PASS real Ansible: desired content and mode, idempotent rerun, drift repair');
}finally{docker('rm','-f',name)}
