// Seed only a disposable, isolated PostgreSQL world with representative historical fixtures.
// Test real authenticated HTTP + UI; never touch production.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {chromium} from '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import {initialSeason} from './dist-server/season.js';
import {createRecruit,initialBuild} from './dist-server/recruitment.js';
const base=new URL(process.env.HCT_TEST_URL??'http://127.0.0.1:5198');
if(!['localhost','127.0.0.1','[::1]'].includes(base.hostname)||process.env.HCT_DISPOSABLE_DB!=='1'||!process.env.DATABASE_URL?.includes('127.0.0.1'))throw Error('Disposable local server and DB required');
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
const browser=await chromium.launch({executablePath:process.env.HCT_CHROMIUM??'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const cookies=['','',''],errors=[];
async function api(i,path,b,status=200){const r=await fetch(new URL('/api/'+path,base),{method:b?'POST':'GET',headers:{'Content-Type':'application/json',cookie:cookies[i]},...(b?{body:JSON.stringify(b)}:{})});const c=r.headers.get('set-cookie');if(c)cookies[i]=c.split(';')[0];const d=await r.json();assert.equal(r.status,status,JSON.stringify(d));return d;}
const m=(id,side,damage)=>({id,side,damage,taken:11,healing:4,received:0,kills:1,deaths:0,altarRounds:3,scoringRounds:1,acted:4});
try{
 const suffix=randomUUID().slice(0,8),password='local-browser372-password',names=[0,1,2].map(i=>'ui372_'+suffix+'_'+i);
 for(let i=0;i<3;i++)await api(i,'auth/register',{username:names[i],password});
 const w=await api(0,'worlds',{name:'Career '+suffix,club:'Blue'});await api(1,'worlds/join',{invite:w.invite,club:'Red'});const root='worlds/'+w.id;
 const s=initialSeason();s.recruit=createRecruit(12,5,7,0,Date.now());s.recruit.phase='management';
 s.recruit.signed=[0,1,2,3,4,5,6,7,9,10,11,12].map((id,i)=>({id,owner:i<6?0:1,price:30,played:1,build:initialBuild(id),history:[{side:i<6?0:1,price:30,at:Date.now()}]}));
 const f={id:1,format:3,extra:false,result:1,score:[12,8],participants:[[0,1,2,3],[6,7,9]],starters:[[0,1,2],[6,7,9]],reward:[50,35],report:{fromRevision:0,round:7,actions:15,heroes:[m(0,1,35),m(1,1,15),m(2,1,12),m(3,1,25),m(6,2,99),m(7,2,11),m(9,2,19),m(8,1,999)]}};
 s.fixtures=[f,{...f,id:2,format:1,participants:[[0],[6]],starters:undefined,result:2,report:undefined},{id:3,format:3,extra:false}];s.points=[5,3];s.wins=[1,1];s.ledger=[{season:1,fixture:1,side:0,amount:50,reason:'比赛奖励'}];
 // Include a private opposing line-up in the state; projection must never serialize it.
 s.current={fixture:3,phase:'lineup',lineups:[null,{starters:[10,11,12],bench:[],secret:'MUST-NOT-LEAK'}],bans:[null,null],mapId:null,deploy:[null,null],battle:null,played:[[],[]]};
 await pool.query('INSERT INTO season_trials_314(world_id,state) VALUES($1,$2) ON CONFLICT(world_id) DO UPDATE SET state=EXCLUDED.state',[w.id,JSON.stringify(s)]);
 const permanent=initialSeason();permanent.recruit=createRecruit(12,5,7,0,Date.now());permanent.recruit.signed=[{id:12,owner:0,price:30,played:0,build:initialBuild(12),history:[{side:0,price:30,at:Date.now()}]}];
 await pool.query('INSERT INTO formal_seasons_315(world_id,state) VALUES($1,$2) ON CONFLICT(world_id) DO UPDATE SET state=EXCLUDED.state',[w.id,JSON.stringify(permanent)]);
 const before=await pool.query('SELECT state FROM season_trials_314 WHERE world_id=$1',[w.id]),permbefore=await pool.query('SELECT state FROM formal_seasons_315 WHERE world_id=$1',[w.id]);
 await api(2,root+'/career-center?mode=trial',undefined,404);await api(0,root+'/career-center?mode=invalid',undefined,400);
 for(let side=0;side<2;side++){
  const v=await api(side,root+'/career-center?mode=trial');assert.equal(v.current.length,6);assert.equal(v.matches.length,2);assert.ok(!JSON.stringify(v).includes('MUST-NOT-LEAK'));assert.ok(v.current.every(h=>side===0?h.id<6:h.id>=6));assert.equal(v.matches[0].appearances.length,side===0?4:3);
  const perm=await api(side,root+'/career-center?mode=permanent');assert.equal(perm.formalLocked,true);assert.equal(perm.matches.length,0);assert.equal(perm.current.length,side===0?1:0);
  const viewport=side?{width:390,height:844}:{width:1440,height:900},context=await browser.newContext({viewport}),p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base.href);await p.getByLabel('账号').fill(names[side]);await p.getByLabel('密码').fill(password);await p.getByRole('button',{name:'登录',exact:true}).click();
  await p.getByRole('button',{name:'进入俱乐部总部'}).click();await p.getByRole('button',{name:'俱乐部数据中心',exact:true}).click();
  await p.getByRole('heading',{name:'英雄出场与贡献'}).waitFor();assert.equal(await p.locator('.career372-table tbody tr').count(),6);
  await p.getByLabel('数据赛制').selectOption('3');await p.locator('.career372-table tbody tr button').first().click();await p.getByRole('heading',{name:/生涯详情/}).waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));assert.equal(await p.locator('.career372-trend section').count(),1);
  await p.getByRole('button',{name:'永久俱乐部',exact:true}).click();await p.getByText(/正式赛事仍未开放。仅展示本队/).waitFor();
  assert.equal(await p.locator('.career372-table tbody tr').count(),side===0?1:0);
  await p.getByRole('button',{name:'12英雄测试赛季',exact:true}).click();await p.locator('.career372-table tbody tr').first().waitFor();
  await context.close();console.log('PASS read-only career desktop/mobile side',side,viewport);
 }
 assert.deepEqual((await pool.query('SELECT state FROM season_trials_314 WHERE world_id=$1',[w.id])).rows,before.rows);
 assert.deepEqual((await pool.query('SELECT state FROM formal_seasons_315 WHERE world_id=$1',[w.id])).rows,permbefore.rows);
 assert.equal(errors.length,0,errors.join(';'));console.log('PASS mode isolation, hidden data, nonmember denial and zero state writes');
}finally{await browser.close();await pool.end()}
