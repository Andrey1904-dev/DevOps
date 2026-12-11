import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const container='devops-academy-site-recovery';
const docker=(...args)=>execFileSync('docker',args,{encoding:'utf8'});
assert.equal(docker('ps','-aq','--filter',`name=^/${container}$`).trim(),'','Existing learner lab must not be changed');
const start=(args)=>spawn(process.execPath,args,{stdio:['ignore','pipe','pipe']});
const ready=async(url)=>{for(let i=0;i<100;i++){try{if((await fetch(url)).ok)return}catch{ /* retry while server starts */ }await new Promise(r=>setTimeout(r,100))}throw Error(`Server did not start: ${url}`)};
const vite=start(['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4173','--strictPort']);
const agent=start(['--import','tsx','apps/lab-agent/src/server.ts']);
let browser;
try{
 const code=await new Promise((resolve,reject)=>{let buf='';const timer=setTimeout(()=>reject(Error('Pairing timeout')),15000);agent.stdout.on('data',part=>{buf+=part;const match=buf.match(/сопряжения \(5 минут\): (\d{6})/);if(match){clearTimeout(timer);resolve(match[1])}});agent.once('exit',()=>reject(Error('Agent exited')))});
 await ready('http://127.0.0.1:4173/');await ready('http://127.0.0.1:4318/');
 browser=await chromium.launch({headless:true});const context=await browser.newContext();const page=await context.newPage();
 await page.goto('http://127.0.0.1:4173/labs');
 const popupPromise=page.waitForEvent('popup');await page.getByRole('button',{name:'Открыть терминал и задание'}).click();const popup=await popupPromise;
 await popup.locator('#lab').selectOption('site-recovery');await popup.locator('#code').fill(code);await popup.locator('#pair').click();
 await popup.locator('#controls').waitFor({state:'visible'});
 await popup.locator('[data-action=start]').click();await popup.waitForResponse(r=>r.url().endsWith('/start'));
 const check=async()=>{const promise=popup.waitForResponse(r=>r.url().endsWith('/check'));await popup.locator('[data-action=check]').click();const response=await promise;assert.equal(response.status(),200);return response.json()};
 assert.equal((await check()).passed,false);
 docker('exec',container,'sh','-c',"printf 'NEXUS ready coast\\n' > fake-health.txt; printf 'мой разбор\\n' > notes.txt");
 assert.equal((await check()).passed,false);
 await popup.locator('#recovery summary').click();for(let i=1;i<=4;i++){await popup.locator('#next-hint').click();assert.equal(await popup.locator('#recovery-hints li').count(),i)}
 await popup.locator('#recovery-explanation').fill('Служба была остановлена. Проверил /health и /dispatch после исправления.');
 docker('exec',container,'sh','-c',"printf 'mode=run\\n' > service.conf");
 let success=false;for(let i=0;i<40;i++){const result=await check();if(result.passed){success=true;break}await new Promise(r=>setTimeout(r,100))}assert.equal(success,true);
 await page.getByRole('status').filter({hasText:'Практика зачтена'}).waitFor();
 await page.goto('http://127.0.0.1:4173/');await page.getByText('40 / 100 XP',{exact:true}).waitFor();
 await check();await page.reload();await page.getByText('40 / 100 XP',{exact:true}).waitFor();
 await popup.reload();await popup.locator('#lab').selectOption('site-recovery');assert.equal(await popup.locator('#recovery-hints li').count(),4);assert.match(await popup.locator('#recovery-explanation').inputValue(),/Служба была остановлена/);
 popup.once('dialog',d=>d.accept());await popup.locator('[data-action=reset]').click();await popup.waitForResponse(r=>r.url().endsWith('/reset'));
 assert.equal(docker('exec',container,'cat','notes.txt'),'мой разбор\n');assert.equal((await check()).passed,false);
 popup.once('dialog',d=>d.accept());await popup.locator('[data-action=stop]').click();await popup.waitForResponse(r=>r.url().endsWith('/stop'));
 console.log('PASS headless learner path: failed/fake rejected, live check, ordered hints, explanation, XP once, reset retains notes');
}finally{
 if(browser)await browser.close();
 const children=[agent,vite];for(const child of children){if(child.exitCode===null){const ended=once(child,'exit');child.kill('SIGTERM');await ended}}
 const id=docker('ps','-aq','--filter',`name=^/${container}$`).trim();
 if(id&&docker('inspect','--format','{{index .Config.Labels "devops-academy.lab"}}',container).trim()==='site-recovery')docker('rm','-f',container);
}
