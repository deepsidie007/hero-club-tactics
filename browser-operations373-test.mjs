// Real isolated trial server, two authenticated browser sessions. Never targets production.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {chromium} from '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import {mapDef,seasonMaps} from './dist-server/mapFeatures.js';
const base=new URL(process.env.HCT_TEST_URL??'http://127.0.0.1:5199');
if(!['localhost','127.0.0.1','[::1]'].includes(base.hostname)||process.env.HCT_DISPOSABLE_DB!=='1')throw Error('Disposable local server required');
const browser=await chromium.launch({executablePath:process.env.HCT_CHROMIUM??'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const cookies=['',''],errors=[];const request=b=>({...b,requestId:randomUUID()});
async function api(i,path,b){const r=await fetch(new URL('/api/'+path,base),{method:b?'POST':'GET',headers:{'Content-Type':'application/json',cookie:cookies[i]},...(b?{body:JSON.stringify(b)}:{})});const c=r.headers.get('set-cookie');if(c)cookies[i]=c.split(';')[0];const d=await r.json();assert.equal(r.status,200,JSON.stringify(d));return d;}
try{
 const suffix=randomUUID().slice(0,8),password='local-browser373-password',names=[0,1].map(i=>'ui373_'+suffix+'_'+i);
 for(let i=0;i<2;i++)await api(i,'auth/register',{username:names[i],password});
 const w=await api(0,'worlds',{name:'Operations '+suffix,club:'Blue'});await api(1,'worlds/join',{invite:w.invite,club:'Red'});const root='worlds/'+w.id,season=root+'/season',rpath=season+'/recruit';
 for(let i=0;i<2;i++)await api(i,rpath,request({action:'joinTrial',confirm:true}));
 async function rec(i,b){const r=await api(i,rpath);return api(i,rpath,request({...b,version:r.state.version}));}
 for(let k=0;k<12;k++){const {state:r}=await api(0,rpath),hero=r.pool[0],i=r.nominee;await rec(i,{action:'nominate',hero});await rec(i,{action:'bid',hero,amount:30});await rec(1-i,{action:'pass',hero});}
 async function act(i,b){const v=await api(i,season);return api(i,season,request({...b,version:v.version}));}
 await act(0,{action:'openSeason'});await act(1,{action:'openSeason'});const s=await act(0,{action:'prepare'}),format=s.fixtures[0].format;
 await act(0,{action:'ban',mapId:seasonMaps[format][0]});await act(1,{action:'ban',mapId:seasonMaps[format][1]});
 const own=await Promise.all([0,1].map(i=>api(i,season))),ids=own.map(v=>v.owned.slice(0,format).map(h=>h.id));
 await act(0,{action:'lineup',starters:ids[0],bench:[]});
 const before=await api(0,season);const pages=[];
 for(let side=0;side<2;side++){
  const viewport=side?{width:390,height:844}:{width:1440,height:900};
  const context=await browser.newContext({viewport}),p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));pages.push(p);
  await p.goto(base.href);await p.getByLabel('账号').fill(names[side]);await p.getByLabel('密码').fill(password);await p.getByRole('button',{name:'登录',exact:true}).click();await p.getByRole('button',{name:'进入俱乐部总部'}).click();
  const task=p.locator('.todo373-item').filter({hasText:side===0?'等待对手 · 锁定首发与替补':'锁定首发与替补'}).filter({hasText:'独立测试'});
  await task.waitFor();assert.equal(await task.getAttribute('data-status'),side===0?'waiting':'action');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
  await task.getByRole('button').click();await p.getByRole('heading',{name:/秘密阵容/}).waitFor();
  assert.equal(await p.locator('.ready373-players span').first().innerText(),side===0?'己方已确认':'等待己方确认');
  assert.equal(await p.locator('.recruit-card[data-selection=starter]').count(),side===0?format:0);
  assert.equal((await api(side,season)).current.revealed,null);
  console.log('PASS locked wait and private roster',side,viewport);
 }
 assert.equal((await api(0,season)).version,before.version);
 await act(1,{action:'lineup',starters:ids[1],bench:[]});
 for(let side=0;side<2;side++){
  const p=pages[side];await p.getByRole('heading',{name:'双方阵容公开 · 秘密部署'}).waitFor({timeout:12000});
  const v=await api(side,season),cells=mapDef(v.current.mapId).tiles.flatMap((t,k)=>t.ap&&t.spawn===(side===0?'blue':'red')?[k]:[]).slice(0,format);
  const selects=p.locator('select').filter({has:p.locator('option', {hasText:'选择出生格'})});
  assert.equal(await selects.count(),format);
  for(let i=0;i<format;i++)await selects.nth(i).selectOption(String(cells[i]));
  assert.equal(await p.getByRole('button',{name:'确认部署',exact:true}).isEnabled(),true);
  await selects.first().selectOption('');assert.equal(await p.getByRole('button',{name:'确认部署',exact:true}).isEnabled(),false);
  await selects.first().selectOption(String(cells[0]));assert.equal(await p.getByRole('button',{name:'确认部署',exact:true}).isEnabled(),true);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));console.log('PASS deployment clear/reselect',side);
 }
 for(let i=0;i<2;i++)await api(i,root+'/formal-season/recruit',request({action:'joinTrial',confirm:true}));
 const p=pages[0];await p.getByRole('button',{name:'返回俱乐部',exact:true}).click();
 await p.getByRole('button',{name:'管理永久英雄',exact:true}).click();await p.getByRole('button',{name:'已签约阵容',exact:true}).click();
 await p.getByRole('button',{name:'查看永久装备仓库',exact:true}).click();await p.getByRole('heading',{name:'永久装备资产',exact:true}).waitFor();
 await p.getByRole('button',{name:'返回英雄管理',exact:true}).click();await p.getByRole('button',{name:'查看永久装备仓库',exact:true}).waitFor();
 await p.getByRole('button',{name:'前往组合交易',exact:true}).click();await p.getByRole('button',{name:'交易市场',exact:true}).waitFor();
 assert.equal(await p.getByRole('button',{name:'交易市场',exact:true}).getAttribute('aria-pressed'),'true');
 await p.getByRole('button',{name:'返回英雄管理',exact:true}).click();await p.getByRole('button',{name:'查看永久装备仓库',exact:true}).waitFor();
 console.log('PASS permanent hero / warehouse / trade round trip');
 assert.equal(errors.length,0,errors.join(';'));assert.equal((await api(0,season)).current.phase,'deploy');console.log('PASS real trial operations and read-only navigation');
}finally{await browser.close()}
