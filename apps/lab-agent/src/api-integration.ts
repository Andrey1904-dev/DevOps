import {execFileSync as exec} from 'node:child_process';
import assert from 'node:assert/strict';
import {createArgs,getLab} from './security.ts';
const lab=getLab('rest-report'),name='academy-api-'+process.pid;
const docker=(...args:string[])=>exec('docker',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']});
docker(...createArgs(Date.now()+60000,'rest-report').map(s=>s===lab.container?name:s));
try{
 docker('exec',name,'/opt/academy/ready.sh');
 const check=()=>docker('exec',name,'/opt/academy/api-check.py');
 assert.throws(check,{status:1});
 const write=(text:string)=>exec('docker',['exec','-i',name,'sh','-c','cat > client.py'],{input:text});
 write('import sys,json,urllib.request,urllib.error\nfrom pathlib import Path\ntry:\n with urllib.request.urlopen(sys.argv[1],timeout=2) as response:\n  rows=json.load(response)\n report={"total":len(rows),"failed":sum(row["status"]=="failed" for row in rows)}\n Path(sys.argv[2]).write_text(json.dumps(report))\nexcept (OSError,ValueError) as error:\n print(str(error),file=sys.stderr)\n sys.exit(1)\n');check();
 write('import sys\nfrom pathlib import Path\nPath(sys.argv[2]).write_text("{}")\n');assert.throws(check,{status:1});
 console.log('PASS real HTTP API, learner client, empty collection, 404 preservation');
}finally{docker('rm','-f',name)}
