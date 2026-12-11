import {execFileSync as exec} from "node:child_process";
import assert from "node:assert/strict";
const name="academy-network-test-"+process.pid;
const docker=(...args)=>exec("docker",args,{encoding:"utf8",stdio:["ignore","pipe","pipe"]});
for(const scenario of ["network-loopback","network-final-exam","site-recovery"]){
 docker("run","-d","--name",name,"--network","none","--read-only","--cap-drop","ALL","--security-opt","no-new-privileges","--user","1000:1000","--memory","128m","--pids-limit","32","--tmpfs","/workspace:rw,noexec,nosuid,size=16777216,uid=1000,gid=1000","-e","ACADEMY_SCENARIO="+scenario,"devops-academy-network:1");
 try{
 docker("exec",name,"/opt/academy/ready.sh");
 assert.throws(()=>docker("exec",name,"/opt/academy/check.sh"),{status:1});
 if(scenario==="site-recovery"){
  docker("exec",name,"sh","-c","echo 'мой разбор' > /workspace/notes.txt; echo 'NEXUS ready coast' > /workspace/fake-health.txt");
  assert.throws(()=>docker("exec",name,"/opt/academy/check.sh"),{status:1});
  docker("exec",name,"sh","-c","printf 'mode=run\\n' > /workspace/service.conf");
  for(let i=0;i<100;i++){try{docker("exec",name,"/opt/academy/check.sh");break}catch{if(i===99)throw Error('Сервис не восстановился');await new Promise(r=>setTimeout(r,100))}}
  docker("exec",name,"/opt/academy/reset.sh");
  assert.equal(docker("exec",name,"cat","/workspace/notes.txt").trim(),"мой разбор");
  assert.throws(()=>docker("exec",name,"/opt/academy/check.sh"),{status:1});
  console.log("PASS site-recovery: negative, fake, live HTTP, preserved notes, reset");
  continue;
 }
 docker("exec",name,"sh","-c",`port=$(ss -H -ltn | awk '{sub(/^.*:/,"",$4);print $4}'); url=http://127.0.0.1:$port; if [ "$ACADEMY_SCENARIO" = network-loopback ]; then echo "$url/health" > endpoint.txt; curl -fsS "$url/health" > health.txt; else echo "$url/dispatch" > client.url; /opt/academy/deliver.sh; echo "wrong_port $port 200" > incident.txt; fi`);
 docker("exec",name,"/opt/academy/check.sh");console.log("PASS",scenario,"real socket and HTTP response");
 }finally{docker("rm","-f",name)}
}
