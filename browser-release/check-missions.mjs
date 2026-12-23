import { chromium,webkit,expect } from "@playwright/test";
import topics from "./content/service-route.json" with {type:"json"};
const base=process.argv.includes("--explanations")?"http://127.0.0.1:4186/DevOps/":"http://127.0.0.1:4183/DevOps/";
for(const engine of [chromium,webkit]){
 const browser=await engine.launch();
 try{
 const width=engine===webkit?375:1440;
 const p=await browser.newPage({viewport:{width,height:850}});
 await p.route("**/*",route=>route.request().url().startsWith(base) ? route.continue() : route.abort());
    p.setDefaultTimeout(4000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const btn=name=>p.getByRole('button',{name,exact:true});
 const link=name=>p.getByRole('link',{name,exact:true});
 const input=p.getByRole('textbox');
 const fit=async()=>{await expect(p.locator('.port-logo')).toBeVisible();expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)};
 await p.goto(base);
 await link('Начать обучение').click();
 await expect(p.locator('.r1-reader h1')).toHaveText('Первое собеседование');await fit();
 await link('Далее').click();await link('Далее').click();
 await expect(p.locator('.worked')).toBeVisible();await fit();
 await expect(p.locator('.worked pre')).toContainText('GET /version');
 await expect(p.locator('.worked')).toContainText('временной недоступности');
 await expect(p.locator('.worked')).toContainText('причину установить нельзя');
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+width+'.png'});
 await btn('Далее').click();
 const t=topics[0],wrong=t.choices[3];
 await p.getByLabel(wrong).check();await expect(p.getByRole("alert")).toHaveCount(0);
 await btn("Проверить ответ").click();
 await expect(p.getByRole('alert')).toContainText(t.feedback[3]);await expect(p.getByRole('alert')).toBeFocused();
 await btn("Попробовать снова").click();await expect(p.getByRole('radio').first()).toBeFocused();
 await p.getByLabel(t.choices[t.right]).check();await btn('Проверить ответ').click();
 for(const [phase,example] of [[2,t.practice],[3,t.exam]]){
 await expect(p.locator('form pre')).toHaveText(example[0]);
 await p.reload();await expect(p.locator('form pre')).toHaveText(example[0]);await fit();
 await btn('1 · Теория').click();await expect(p.locator('.worked')).toBeVisible();
 await link('NEXUS · главная').click();await link('Продолжить').click();await expect(p.locator('form pre')).toHaveText(example[0]);
 const check=btn('Проверить результат');
 await check.click();await expect(p.getByRole('alert')).toContainText('Введи ответ');
 await input.fill('X');await check.click();await expect(p.getByRole('alert')).toContainText('формат');
 await input.fill('Z7 100');await check.click();await expect(p.getByRole('alert')).toContainText(phase===2?'не совпало':'не подтверждён');
 if(phase===2){
   await btn("Подсказка").click();
   await expect(p.getByText(t.nudge,{exact:true})).toBeVisible();
   await expect(p.getByText(t.hint,{exact:true})).toHaveCount(0);
   await btn("Ещё подсказка").click();
   await expect(p.getByText(t.hint,{exact:true})).toBeVisible();
 }else{
   await expect(btn("Подсказка")).toHaveCount(0);
   await expect(p.getByText(t.hint,{exact:true})).toHaveCount(0);
 }
 await input.fill(example[1]);await check.click();
 }
 await p.getByRole('heading',{name:'Зачёт за мини-экзамен'}).waitFor();
 await p.getByRole('link',{name:/Далее ·/}).click();await expect(p.locator('.mission h1')).toHaveText(topics[1].title);
 await p.goto(base+'workshop/handoff/');await expect(p.getByText(/Сначала заверши предыдущие миссии/)).toBeVisible();await p.locator('.mission a.primary').click();await expect(p.locator('.mission h1')).toHaveText(topics[1].title);
 await p.goto(base+'labs/?task=first-day-files');await expect(p.locator('.port-log')).toContainText("Пока нет");await btn('Получить код попытки').click();await p.locator('#challenge').waitFor();await fit();
 await p.getByRole('link',{name:/Вернуться в миссию/}).click();await expect(p).toHaveURL(/workshop\/path/);
 expect(errors).toEqual([]);console.log(engine.name(),"interview to second mission, gates and lab navigation OK");
 }finally{await browser.close()}
}
