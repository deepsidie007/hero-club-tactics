// Real browser contexts on the disposable local server; no API mocks or production credentials.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {chromium as playwright} from '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import {mapDef,seasonMaps} from './dist-server/mapFeatures.js';
const base=new URL(process.env.HCT_TEST_URL??'http://127.0.0.1:5187');
if(!['localhost','127.0.0.1','[::1]'].includes(base.hostname)||process.env.HCT_DISPOSABLE_DB!=='1')throw Error('Disposable local test server required');
const browser=await playwright.launch({executablePath:process.env.HCT_CHROMIUM??'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless:true});
const cookies=['',''];
async function api(side,path,b){const r=await fetch(new URL('/api/'+path,base),{method:b?'POST':'GET',headers:{'Content-Type':'application/json',cookie:cookies[side]},...(b?{body:JSON.stringify(b)}:{})});const c=r.headers.get('set-cookie');if(c)cookies[side]=c.split(';')[0];const d=await r.json();assert.equal(r.status,200,JSON.stringify(d));return d;}
const req=b=>({...b,requestId:randomUUID()});
try{const suffix=randomUUID().slice(0,8),password='browser-qa-317-password',names=[0,1].map(i=>'hctui_'+suffix+'_'+i);for(let i=0;i<2;i++)await api(i,'auth/register',{username:names[i],password});const w=await api(0,'worlds',{name:'Real browser test '+suffix,club:'Blue'});await api(1,'worlds/join',{invite:w.invite,club:'Red'});const season='worlds/'+w.id+'/formal-season',rpath=season+'/recruit',bpath=season+'/battle';
 await api(0,rpath,req({action:'joinTrial',confirm:true}));await api(1,rpath,req({action:'joinTrial',confirm:true}));async function rec(i,b){const d=await api(i,rpath);return api(i,rpath,req({...b,version:d.state.version}));}for(let i=0;i<12;i++){const {state:s}=await api(0,rpath),side=s.nominee,hero=s.pool[0];await rec(side,{action:'nominate',hero});await rec(side,{action:'bid',hero,amount:30});await rec(1-side,{action:'pass',hero});}async function act(i,b){const d=await api(i,season);return api(i,season,req({...(b.action==="openSeason"?{confirm:true}:{}),...b,version:d.version}));}await act(0,{action:'openSeason'});await act(1,{action:'openSeason'});let s=await act(0,{action:'prepare'}),n=s.fixtures[0].format;for(let i=0;i<2;i++)await act(i,{action:'ban',mapId:seasonMaps[n][0]});for(let i=0;i<2;i++){s=await api(i,season);await act(i,{action:'lineup',starters:s.owned.slice(0,n).map(h=>h.id),bench:[]});}for(let i=0;i<2;i++){s=await api(i,season);const positions=mapDef(s.current.mapId).tiles.flatMap((t,k)=>t.ap&&t.spawn===(i===0?'blue':'red')?[k]:[]).slice(0,n);await act(i,{action:'deploy',positions});}
 const errors=[],pages=[];async function enter(p){await p.getByRole('button',{name:'正式赛事 · 验收候选'}).click();await p.getByRole('button',{name:'进入全屏真人战场'}).click();try{await p.locator('.tactics-svg').waitFor({timeout:12000})}catch(e){console.error('Battle page:',(await p.locator('body').innerText()).slice(0,1500));console.error('Page errors:',errors);throw e}}
 for(let side=0;side<2;side++){const context=await browser.newContext({viewport:{width:1440,height:900}}),p=await context.newPage();p.on('pageerror',e=>{errors.push(e.message);console.error('Browser page error:',e.message)});await p.goto(base.href);await p.getByLabel('账号').fill(names[side]);await p.getByLabel('密码').fill(password);await p.getByRole('button',{name:'登录',exact:true}).click();await enter(p);pages.push(p);}
 const before=await api(0,bpath),turn=before.turn-1;
 const acting=pages[turn],other=pages[1-turn];await acting.locator('.battle-link356.connected').waitFor();await other.locator('.battle-link356.connected').waitFor();
 let first=null,tries=0;
 await acting.route('**/formal-season/battle',async route=>{
  if(route.request().method()!=='POST'){await route.continue();return}
  const body=route.request().postDataJSON();tries++;
  if(tries===1){first=body;const response=await route.fetch();assert.equal(response.status(),200);await route.abort('failed');return}
  assert.deepEqual(body,first);await route.continue();
 });
await pages[turn].getByRole('button',{name:'打开人物操作'}).click();await pages[turn].getByRole('button',{name:'结束行动',exact:true}).click();let after;for(let i=0;i<40;i++){after=await api(turn,bpath);if(after.version>before.version)break;await new Promise(r=>setTimeout(r,100));}assert.equal(after.version,before.version+1);
 await acting.locator('.battle-link356.connected').waitFor({timeout:20000});assert.equal(tries,2);assert.equal((await api(turn,bpath)).version,after.version);
 await other.context().setOffline(true);await other.getByRole('status').filter({hasText:'网络断开'}).waitFor({timeout:10000});
 await other.context().setOffline(false);await other.locator('.battle-link356.connected').waitFor({timeout:20000});
 await pages[1-turn].reload();await enter(pages[1-turn]);const recovered=await api(1-turn,bpath);assert.equal(recovered.version,after.version);await pages[1-turn].getByRole('button',{name:'阵容',exact:true}).click();await pages[1-turn].getByText('替补席',{exact:true}).waitFor();assert.equal(errors.length,0,errors.join('; '));console.log('PASS: real dual browsers, lost POST response same request ID, offline/online and reload recovery, format '+n);
}finally{await browser.close()}
