// Local Vite preview only; this test never signs into a club or touches a database.
import assert from 'node:assert/strict';
import chromium from '@sparticuz/chromium';
import {chromium as playwright} from '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const base=new URL(process.env.HCT_TEST_URL??'http://127.0.0.1:5189');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(base.hostname));
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const p=await browser.newPage({viewport});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(base.href);await p.getByRole('button',{name:'平衡报告'}).click();await p.getByRole('heading',{name:'英雄平衡实验室'}).waitFor();await p.getByRole('button',{name:'历史实验'}).click();await p.getByRole('heading',{name:'12英雄单挑对照'}).waitFor();assert.equal(await p.locator('.balance-hero').count(),12);
  await p.getByLabel('方案',{exact:true}).selectOption('light');assert.equal(await p.getByLabel('成长阶段').locator('option').count(),1);await p.getByLabel('方案',{exact:true}).selectOption('focused');await p.getByLabel('成长阶段').selectOption('2');
  await p.locator('.balance-hero').filter({hasText:'听风'}).click();await p.getByRole('heading',{name:'听风 · 远程游击'}).waitFor();assert.equal(await p.locator('.balance-table').first().locator('tbody tr').count(),11);
  await p.getByRole('button',{name:'专项复验'}).click();await p.getByRole('heading',{name:'远程策略敏感性复验 · Lv.2'}).waitFor();assert.equal(errors.length,0,errors.join('; '));await p.getByRole('button',{name:'返回大厅'}).click();await p.getByRole('button',{name:'历史实验'}).waitFor();await p.getByRole('button',{name:'返回大厅'}).click();await p.getByRole('button',{name:'单人练习'}).waitFor();await p.close();
 }
 console.log('PASS desktop and mobile: lab navigation, 12 heroes, profile and tier controls, 11 matched opponents, no page errors');
}finally{await browser.close()}
