import {test,expect} from '@playwright/test';
test('failed practice remains actionable and a passed retry unlocks evidence achievements',async({page})=>{
 async function attempt(passed:boolean,id:string,at:string){
  await page.goto('/labs');
  await page.locator('input[type=file]').setInputFiles({name:'result.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schemaVersion:1,source:'personal-local-agent',independentCertification:false,status:'checked',labVersion:'1.0.0',labId:'compose-release',attemptId:id,checkedAt:at,passed}))});
  await expect(page.getByRole('status')).toContainText(passed?'Практика зачтена':'Попытка сохранена');
  await page.goto('/skills');
 }
 await attempt(false,'d'.repeat(32),'2026-12-01T10:00:00Z');
 await expect(page.getByRole('heading',{name:'Достижения NEXUS · 0 / 6'})).toBeVisible();
 const errors=page.locator('section').filter({has:page.getByRole('heading',{name:'Работа над ошибками',exact:true})});
 await expect(errors.getByRole('link')).toHaveCount(1);
 await attempt(true,'e'.repeat(32),'2026-12-02T10:00:00Z');
 await expect(page.getByRole('heading',{name:'Достижения NEXUS · 2 / 6'})).toBeVisible();
 await expect(errors.getByRole('link')).toHaveCount(0);
 await page.reload();
 await expect(page.getByRole('heading',{name:'Достижения NEXUS · 2 / 6'})).toBeVisible();
});
