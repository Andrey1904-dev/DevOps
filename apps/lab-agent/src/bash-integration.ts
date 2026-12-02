import {execFileSync as exec} from 'node:child_process';
import assert from 'node:assert/strict';
import {createArgs,getLab} from './security.ts';
const lab=getLab('bash-backup'),name='academy-bash-test-'+process.pid;
const docker=(...args:string[])=>exec('docker',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']});
docker(...createArgs(Date.now()+60000,'bash-backup').map(s=>s===lab.container?name:s));
try{
 docker('exec',name,'/opt/academy/ready.sh');
 const check=()=>docker('exec',name,'/opt/academy/bash-check.sh');
 assert.throws(check,{status:1});
 const write=(text:string)=>exec('docker',['exec','-i',name,'sh','-c','cat > /workspace/backup.sh'],{input:text});
 write('cp -- "$1" "$2"\n');check();
 write('cat "$1" > "$2"\n');assert.throws(check,{status:1});
 write('cp -- $1 $2\n');assert.throws(check,{status:1});
 console.log('PASS Bash: real execution, spaced paths, missing source and destination preservation');
}finally{docker('rm','-f',name)}
