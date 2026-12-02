import {execFileSync as exec} from 'node:child_process';
import assert from 'node:assert/strict';
import {createArgs,getLab} from './security.ts';
const lab=getLab('ansible-config'),name='academy-ansible-agent-'+process.pid;
const docker=(...args:string[])=>exec('docker',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']});
docker(...createArgs(Date.now()+60000,'ansible-config').map(s=>s===lab.container?name:s));
try{
 docker('exec',name,'/opt/academy/ready.sh');
 const check=()=>docker('exec',name,'/opt/ansible/check.sh');
 assert.throws(check,{status:1});
 docker('exec',name,'cp','/opt/ansible/site.yml','/workspace/site.yml');
 check();
 docker('exec',name,'sh','-c','chmod u+w site.yml; echo broken > site.yml');assert.throws(check,{status:1});
 console.log('PASS student Ansible playbook, live state, idempotency, repair and invalid input');
}finally{docker('rm','-f',name)}
