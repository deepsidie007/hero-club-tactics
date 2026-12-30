// Two independent real browser sessions against an explicitly disposable local database.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {chromium} from '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const base=new URL(process.env.HCT_TEST_URL??'http://127.0.0.1:5205');
if(!['localhost','127.0.0.1','[::1]'].includes(base.hostname)||process.env.HCT_DISPOSABLE_DB!=='1')throw Error('Disposable local server required');
const browser=await chromium.launch({executablePath:process.env.HCT_CHROMIUM??'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const cookies=['',''],errors=[];const request=b=>({...b,requestId:randomUUID()});
async function api(i,path,b){const r=await fetch(new URL('/api/'+path,base),{method:b?'POST':'GET',headers:{'Content-Type':'application/json',cookie:cookies[i]},...(b?{body:JSON.stringify(b)}:{})});const c=r.headers.get('set-cookie');if(c)cookies[i]=c.split(';')[0];const d=await r.json();assert.equal(r.status,200,JSON.stringify(d));return d;}
async function until(fn){for(let i=0;i<60;i++){if(await fn())return;await new Promise(r=>setTimeout(r,100))}throw Error('state did not advance')}
try{
 const suffix=randomUUID().slice(0,8),password='local-browser375-password',names=[0,1].map(i=>'ui375_'+suffix+'_'+i);
 for(let i=0;i<2;i++)await api(i,'auth/register',{username:names[i],password});
 const w=await api(0,'worlds',{name:'Opening '+suffix,club:'Blue'});await api(1,'worlds/join',{invite:w.invite,club:'Red'});const season='worlds/'+w.id+'/formal-season',rpath=season+'/recruit';
 for(let i=0;i<2;i++)await api(i,rpath,request({action:'joinTrial',confirm:true}));
 async function rec(i,b){const r=await api(i,rpath);return api(i,rpath,request({...b,version:r.state.version}));}
 for(let k=0;k<12;k++){const {state:r}=await api(0,rpath),hero=r.pool[0],i=r.nominee;await rec(i,{action:'nominate',hero});await rec(i,{action:'bid',hero,amount:30});await rec(1-i,{action:'pass',hero});}
 const pages=[];
 for(let i=0;i<2;i++){
  const ctx=await browser.newContext({viewport:i?{width:390,height:844}:{width:1440,height:900}}),p=await ctx.newPage();
  p.on('pageerror',e=>errors.push(e.message));await p.goto(base.href);await p.getByLabel('账号').fill(names[i]);await p.getByLabel('密码').fill(password);await p.getByRole('button',{name:'登录',exact:true}).click();await p.getByRole('button',{name:'正式赛事 · 验收候选'}).click();await p.getByRole('button',{name:'检查并确认开启赛季'}).waitFor();pages.push(p);
 }
 async function dialog(i){await pages[i].getByRole('button',{name:'检查并确认开启赛季'}).click();const dlg=pages[i].getByRole('dialog');await dlg.getByText('装备绑定',{exact:true}).waitFor();assert.equal(await dlg.getByRole('button',{name:'确认开启正式赛季'}).isDisabled(),true);return dlg}
 async function confirm(i){const dlg=await dialog(i);await dlg.getByRole('checkbox').check();await dlg.getByRole('button',{name:'确认开启正式赛季'}).click();await dlg.waitFor({state:'hidden'});}
 let d=await dialog(0);await d.getByRole('button',{name:'关闭',exact:true}).click();assert.deepEqual((await api(0,season)).openReady,[false,false]);
 await confirm(0);await until(async()=> (await api(1,season)).openReady[0]);await pages[0].getByRole('button',{name:'撤回开赛确认'}).click();await until(async()=> !(await api(1,season)).openReady[0]);await confirm(0);
 await pages[1].locator('.opening-status375').getByText('已确认',{exact:true}).waitFor();await confirm(1);await until(async()=> (await api(0,season)).fixtures.length===10);assert.equal(errors.length,0,errors.join('; '));
 console.log('PASS 375 desktop/mobile: read-only modal, disabled until explicit consent, withdrawal, second manager schedules 10 fixtures');
}finally{await browser.close()}
