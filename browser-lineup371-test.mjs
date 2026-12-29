// Isolated local HTTP/PostgreSQL; no production accounts or writes.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {chromium} from '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import {seasonMaps} from './dist-server/mapFeatures.js';
const base=new URL(process.env.HCT_TEST_URL??'http://127.0.0.1:5197');
if(!['localhost','127.0.0.1','[::1]'].includes(base.hostname)||process.env.HCT_DISPOSABLE_DB!=='1')throw Error('Disposable local server required');
const browser=await chromium.launch({executablePath:process.env.HCT_CHROMIUM??'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const cookies=['',''],errors=[];const request=b=>({...b,requestId:randomUUID()});
async function api(i,path,b){const r=await fetch(new URL('/api/'+path,base),{method:b?'POST':'GET',headers:{'Content-Type':'application/json',cookie:cookies[i]},...(b?{body:JSON.stringify(b)}:{})});const c=r.headers.get('set-cookie');if(c)cookies[i]=c.split(';')[0];const d=await r.json();assert.equal(r.status,200,JSON.stringify(d));return d;}
try{
 const suffix=randomUUID().slice(0,8),password='local-browser371-password',names=[0,1].map(i=>'ui371_'+suffix+'_'+i);
 for(let i=0;i<2;i++)await api(i,'auth/register',{username:names[i],password});
 const w=await api(0,'worlds',{name:'Tactics '+suffix,club:'Blue'});await api(1,'worlds/join',{invite:w.invite,club:'Red'});const root='worlds/'+w.id,season=root+'/season',rpath=season+'/recruit';
 for(let i=0;i<2;i++)await api(i,rpath,request({action:'joinTrial',confirm:true}));
 async function rec(i,b){const r=await api(i,rpath);return api(i,rpath,request({...b,version:r.state.version}));}
 for(let k=0;k<12;k++){const {state:r}=await api(0,rpath),hero=r.pool[0],i=r.nominee;await rec(i,{action:'nominate',hero});await rec(i,{action:'bid',hero,amount:30});await rec(1-i,{action:'pass',hero});}
 async function act(i,b){const v=await api(i,season);return api(i,season,request({...b,version:v.version}));}
 await act(0,{action:'openSeason'});await act(1,{action:'openSeason'});const s=await act(0,{action:'prepare'}),format=s.fixtures[0].format;
 await act(0,{action:'ban',mapId:seasonMaps[format][0]});await act(1,{action:'ban',mapId:seasonMaps[format][1]});
 const own=await Promise.all([0,1].map(i=>api(i,season))),ids=own.map(v=>v.owned.slice(0,format).map(h=>h.id));
 await act(0,{action:'lineup',starters:ids[0],bench:[]});
 const pages=[];
 for(let side=0;side<2;side++){
  const viewport=side?{width:390,height:844}:{width:1440,height:900};
  const context=await browser.newContext({viewport}),p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));pages.push(p);
  await p.goto(base.href);await p.getByLabel('账号').fill(names[side]);await p.getByLabel('密码').fill(password);await p.getByRole('button',{name:'登录',exact:true}).click();
  await p.getByRole('button',{name:'进入俱乐部总部'}).click();await p.getByRole('button',{name:'赛季运营日程'}).click();
  await p.getByRole('button',{name:'前往处理',exact:true}).click();
  await p.getByRole('button',{name:'阵容分析',exact:true}).click();
  await p.getByRole('heading',{name:'赛前阵容分析',exact:true}).waitFor();
  assert.equal(await p.getByRole('heading',{name:'对方公开阵容'}).count(),0);
  assert.equal((await api(side,season)).current.revealed,null);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
  console.log('PASS private',side,viewport);
 }
 await act(1,{action:'lineup',starters:ids[1],bench:[]});
 const before=await api(0,season);
 for(let side=0;side<2;side++){
  const p=pages[side];await p.getByRole('heading',{name:'对方公开阵容'}).waitFor({timeout:12000});
  assert.equal(await p.locator('.lineup371-crew').count(),2);
  assert.equal(await p.locator('.lineup371-speed span').count(),2*format);
  assert.equal(await p.locator('.lineup371-hero').count(),2*format);
  await p.locator('.lineup371-hero summary').first().click();assert.equal(await p.locator('.lineup371-hero[open]').count(),1);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
  console.log('PASS revealed',side);
 }
 const after=await api(0,season);assert.equal(after.version,before.version);assert.deepEqual(after.current,before.current);assert.equal(errors.length,0,errors.join(';'));console.log('PASS all read-only, no errors');
}finally{await browser.close()}
