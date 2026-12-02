import {execFileSync as exec} from "node:child_process";
import assert from "node:assert/strict";
const name="academy-tls-test-"+process.pid;
const docker=(...args)=>exec("docker",args,{encoding:"utf8",stdio:["ignore","pipe","pipe"]});
docker("run","-d","--name",name,"--network","none","--read-only","--cap-drop","ALL","--security-opt","no-new-privileges","--user","1000:1000","--memory","128m","--pids-limit","32","--tmpfs","/workspace:rw,noexec,nosuid,size=16777216,uid=1000,gid=1000","-e","ACADEMY_SCENARIO=network-dns-tls","devops-academy-network:1");
try{
docker("exec",name,"/opt/academy/ready.sh");
assert.throws(()=>docker("exec",name,"/opt/academy/secure-check.sh"),{status:1});
assert.throws(()=>docker("exec",name,"curl","--noproxy","*","-fsS","--resolve","nexus.test:8443:127.0.0.1","https://nexus.test:8443/health"),{status:60});
assert.throws(()=>docker("exec",name,"curl","--noproxy","*","-fsS","--cacert","trust.pem","https://127.0.0.1:8443/health"),{status:60});
docker("exec",name,"sh","-c","dig @127.0.0.1 -p 1053 nexus.test A +short > dns.txt && curl --noproxy '*' -fsS --cacert trust.pem --resolve nexus.test:8443:127.0.0.1 https://nexus.test:8443/health > health.txt");
docker("exec",name,"/opt/academy/secure-check.sh");
docker("exec",name,"/opt/academy/reset.sh");
assert.throws(()=>docker("exec",name,"/opt/academy/secure-check.sh"),{status:1});
console.log("PASS real DNS UDP, TLS trust rejection, name rejection, HTTPS success, reset");
}finally{docker("rm","-f",name)}
