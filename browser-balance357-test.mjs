import assert from 'node:assert/strict';
import {chromium} from '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const base=new URL(process.env.HCT_TEST_URL??'http://127.0.0.1:5189');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(base.hostname));
const browser=await chromium.launch({executablePath:process.env.HCT_CHROMIUM??'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless:true});
try{
for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const p=await browser.newPage({viewport});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(base.href);
 await p.getByRole('button',{name:'平衡报告'}).click();await p.getByRole('heading',{name:'V3.0.62 · 英雄机制专项'}).waitFor();await p.getByLabel('机制英雄').selectOption('wind');await p.getByText('标记伤害×1.35＋首个脱战免机会攻击',{exact:true}).first().waitFor();await p.getByLabel('机制英雄').selectOption('mechanic');await p.getByText('邻接自有有效石墙普攻伤害×1.4',{exact:true}).first().waitFor();await p.getByLabel('机制赛制').selectOption('5');await p.getByRole('button',{name:'最终平衡',exact:true}).click();await p.getByRole('heading',{name:'V3.0.61 · 最终平衡复验'}).waitFor();assert.equal(await p.getByRole('table',{name:'逐件装备对照'}).locator('tbody tr').count(),72);await p.getByLabel('装备部位').selectOption('武器');assert.ok(await p.getByRole('table',{name:'逐件装备对照'}).locator('tbody tr').count()<72);await p.getByLabel('装备部位').selectOption('全部');await p.getByRole('button',{name:'修正复验',exact:true}).click();await p.getByRole('heading',{name:'V3.0.58 · 机制修正复验'}).waitFor();await p.getByLabel('复验阶段').selectOption('rookie');await p.getByLabel('复验赛制').selectOption('5');await p.getByRole('button',{name:'英雄对阵',exact:true}).click();await p.getByRole('heading',{name:'12 英雄全组合对阵'}).waitFor();
 assert.equal(await p.locator('.review-heroes357 button').count(),12);
 await p.getByLabel('成长阶段').selectOption('rookie');await p.locator('.review-heroes357 button').filter({hasText:'听风'}).click();
 await p.getByRole('heading',{name:'听风 · 远程游击'}).waitFor();assert.equal(await p.locator('.balance-table').first().locator('tbody tr').count(),11);
 await p.getByRole('button',{name:'装备与成长',exact:true}).click();await p.getByRole('heading',{name:'全部 72 件装备 · 单件合法性审计'}).waitFor();assert.ok(await p.getByText(/晨星/).count());
 await p.getByRole('button',{name:'阵容克制',exact:true}).click();await p.getByLabel('赛制').selectOption('5');assert.equal(await p.locator('.review-team357').count(),4);
 await p.getByRole('button',{name:'候选方案',exact:true}).click();await p.getByRole('heading',{name:'候选 B · 定向调整'}).waitFor();
 await p.getByRole('button',{name:'历史实验'}).click();await p.getByRole('heading',{name:'12英雄单挑对照'}).waitFor();
 await p.getByRole('button',{name:'返回大厅'}).click();await p.getByRole('button',{name:'历史实验'}).waitFor();
 assert.equal(errors.length,0,errors.join('; '));await p.getByRole('button',{name:'返回大厅'}).click();await p.getByRole('button',{name:'单人练习'}).waitFor();await p.close();
 console.log('PASS',viewport.width,viewport.height);
}
}finally{await browser.close()}
