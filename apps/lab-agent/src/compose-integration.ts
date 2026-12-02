import {composeLab} from './composeLab';
import {execFileSync as exec} from 'node:child_process';
import assert from 'node:assert/strict';
const expires=Date.now()+60000;
await composeLab('start',expires);
try{
 await assert.rejects(()=>composeLab('check',expires),e=>(e as {code:number}).code===1);
 exec('docker',['exec','devops-academy-compose-release-proxy-1','sh','-ec','sed -i s/app:8089/app:8080/ /tmp/learner.conf; nginx -t -c /tmp/learner.conf; nginx -s reload -c /tmp/learner.conf']);
 let result='';for(let i=0;i<20;i++){try{result=await composeLab('check',expires);break}catch{await new Promise(r=>setTimeout(r,100))}}
 assert.match(result,/Nginx/);
 await composeLab('reset',expires);
 await assert.rejects(()=>composeLab('check',expires),e=>(e as {code:number}).code===1);
 console.log('PASS student Compose: actual 502, upstream repair, live HTTP/Registry check, reset');
}finally{await composeLab('stop',expires)}
