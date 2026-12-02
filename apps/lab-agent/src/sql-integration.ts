import {execFileSync as exec} from 'node:child_process';
import assert from 'node:assert/strict';
import {createArgs,getLab} from './security.ts';
const lab=getLab('sql-report'),name='academy-sql-'+process.pid;
const docker=(...args:string[])=>exec('docker',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']});
docker(...createArgs(Date.now()+60000,'sql-report').map(s=>s===lab.container?name:s));
try{
 docker('exec',name,'/opt/academy/ready.sh');
 const check=()=>docker('exec',name,'/opt/academy/check.sh');
 assert.throws(check,{status:1});
 const write=(text:string)=>exec('docker',['exec','-i',name,'sh','-c','cat > report.sql'],{input:text});
 write("SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE status='failed') AS failed FROM nodes;");check();
 write('SELECT 3,2;');assert.throws(check,{status:1});
 docker('exec',name,'/opt/academy/reset.sh');
 assert.equal(docker('exec',name,'psql','-XAtc','SELECT COUNT(*) FROM nodes').trim(),'3');
 exec('docker',['exec','-i',name,'sh','-c','cat > summarize.py'],{input:'import sys,json\nfrom pathlib import Path\ntry:\n rows=json.loads(Path(sys.argv[1]).read_text())\n result={"total":len(rows),"failed":sum(r["status"]=="failed" for r in rows)}\n Path(sys.argv[2]).write_text(json.dumps(result))\nexcept (OSError,ValueError) as e:\n print(str(e),file=sys.stderr)\n sys.exit(1)\n'});
 write("SELECT COUNT(*), COUNT(*) FILTER (WHERE status='failed') FROM nodes;");
 docker('exec',name,'/opt/academy/exam-check.sh');
 console.log('PASS PostgreSQL: real SQL, variable data, empty set, reset');
}finally{docker('rm','-f',name)}
