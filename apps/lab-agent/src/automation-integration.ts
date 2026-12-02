import {execFileSync as exec} from 'node:child_process';
import assert from 'node:assert/strict';
import {createArgs,getLab} from './security.ts';
for(const id of ['git-merge','python-report'] as const){
 const lab=getLab(id),name='academy-auto-'+id+'-'+process.pid;
 const docker=(...args:string[])=>exec('docker',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']});
 docker(...createArgs(Date.now()+60000,id).map(s=>s===lab.container?name:s));
 try{
 docker('exec',name,'/opt/academy/ready.sh');
 const check=()=>docker('exec',name,id==='git-merge'?'/opt/academy/git-check.sh':'/opt/academy/python-check.py');
 assert.throws(check,{status:1});
 if(id==='git-merge'){
 docker('exec',name,'sh','-ec','mkdir repository; cd repository; git init -b main; git config user.name Learner; git config user.email learner@academy.invalid; printf "NEXUS ready\\n" > status.txt; git add status.txt; git commit -m initial; git switch -c feature-backup; printf "backup verified\\n" >> status.txt; git commit -am backup; git switch main; git merge --no-ff feature-backup -m merge');check();
 docker('exec',name,'sh','-c','echo damaged >> repository/status.txt');assert.throws(check,{status:1});
 }else{
 exec('docker',['exec','-i',name,'sh','-c','cat > summarize.py'],{input:'import sys,json\nfrom pathlib import Path\ntry:\n rows=json.loads(Path(sys.argv[1]).read_text())\n result={"total":len(rows),"failed":sum(r["status"]=="failed" for r in rows)}\n Path(sys.argv[2]).write_text(json.dumps(result))\nexcept (OSError,ValueError) as e:\n print(str(e),file=sys.stderr)\n sys.exit(1)\n'});check();
 docker('exec',name,'sh','-c','echo "print(123)" > summarize.py');assert.throws(check,{status:1});
 }
 console.log('PASS',id,'real student execution and negative state');
 }finally{docker('rm','-f',name)}
}
