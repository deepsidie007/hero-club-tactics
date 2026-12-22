// Run after match-report318-e2e.mjs against its disposable database, never production.
import assert from 'node:assert/strict';
import pg from 'pg';
import chromium from '@sparticuz/chromium';
import {chromium as playwright} from '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const base=new URL(process.env.HCT_TEST_URL??'http://127.0.0.1:5187'),dburl=new URL(process.env.DATABASE_URL??'postgresql://localhost/missing');
if(!['localhost','127.0.0.1','[::1]'].includes(base.hostname)||!['localhost','127.0.0.1','[::1]'].includes(dburl.hostname)||process.env.HCT_DISPOSABLE_DB!=='1')throw Error('Disposable local test only');
const db=new pg.Pool({connectionString:dburl.toString()});
const names=(await db.query("SELECT username FROM users WHERE username LIKE 'hct318_%_0' OR username LIKE 'hct318_%_1' ORDER BY username")).rows.map(x=>x.username);await db.end();assert.equal(names.length,2);
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});const errors=[];
try{for(const name of names){const context=await browser.newContext({viewport:{width:1440,height:900}}),p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(base.href);await p.getByLabel('账号').fill(name);await p.getByLabel('密码').fill('disposable-test-only-318');await p.getByRole('button',{name:'登录',exact:true}).click();await p.getByRole('button',{name:'正式赛事 · 验收候选'}).click();await p.getByRole('button',{name:'统计',exact:true}).first().click();await p.getByRole('heading',{name:'赛后技术统计'}).waitFor();assert.equal(await p.locator('.match-report table').count(),2);assert.ok(await p.locator('.match-report tbody tr').count()>=2);await p.getByRole('button',{name:'返回赛事中心'}).click();await p.getByRole('heading',{name:'历史赛季'}).waitFor();await context.close();}assert.deepEqual(errors,[]);console.log('PASS: two authenticated browsers, archived report tables, return navigation, no page errors');}finally{await browser.close();}
