// Disposable HTTP/PostgreSQL backend; verify actual UI and a committed response lost by browser.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {chromium} from '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const base=new URL(process.env.HCT_TEST_URL??'http://127.0.0.1:5194');
if(!['localhost','127.0.0.1','[::1]'].includes(base.hostname)||process.env.HCT_DISPOSABLE_DB!=='1')throw Error('Disposable local server required');
const browser=await chromium.launch({executablePath:process.env.HCT_CHROMIUM??'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const cookies=['',''],errors=[];
async function api(i,path,b){const r=await fetch(new URL('/api/'+path,base),{method:b?'POST':'GET',headers:{'Content-Type':'application/json',cookie:cookies[i]},...(b?{body:JSON.stringify(b)}:{})});const c=r.headers.get('set-cookie');if(c)cookies[i]=c.split(';')[0];const data=await r.json();assert.equal(r.status,200,JSON.stringify(data));return data;}
try{
 const suffix=randomUUID().slice(0,8),password='local-browser369-password',names=[0,1].map(i=>'ui369_'+suffix+'_'+i),name='UI archive '+suffix;
 for(let i=0;i<2;i++)await api(i,'auth/register',{username:names[i],password});
 const w=await api(0,'worlds',{name,club:'Blue'});await api(1,'worlds/join',{invite:w.invite,club:'Red'});const root='worlds/'+w.id;
 await api(0,root+'/delete',{action:'confirm',name,players:2,revision:0});await api(1,root+'/delete',{action:'confirm',name,players:2,revision:0});
 const pages=[];
 for(let i=0;i<2;i++){const c=await browser.newContext({viewport:i?{width:390,height:844}:{width:1440,height:900}}),p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(base.href);await p.getByLabel('账号').fill(names[i]);await p.getByLabel('密码').fill(password);await p.getByRole('button',{name:'登录',exact:true}).click();await p.getByRole('button',{name:'封存世界',exact:true}).click();await p.getByText(name,{exact:true}).waitFor();await p.getByRole('button',{name:'申请恢复',exact:true}).click();await p.getByLabel('确认恢复世界名称').fill(name);await p.getByRole('button',{name:'确认恢复',exact:true}).click();pages.push(p);}
 await pages[1].getByRole('button',{name:'进入俱乐部 · 装备经营'}).waitFor();await pages[0].getByRole('button',{name:'刷新封存列表'}).click();await pages[0].getByText('没有封存世界',{exact:true}).waitFor();await pages[0].getByRole('button',{name:'关闭弹窗'}).click();await pages[0].getByRole('button',{name:'刷新',exact:true}).click();
 const p=pages[0];await p.getByRole('button',{name:'进入俱乐部 · 装备经营'}).click();const before=await api(0,root+'/economy');let first=null,tries=0;
 await p.route('**/economy',async route=>{if(route.request().method()!=='POST'){await route.continue();return}const body=route.request().postDataJSON();tries++;if(tries===1){first=body;const response=await route.fetch();assert.equal(response.status(),200);await route.abort('failed');return}assert.deepEqual(body,first);await route.continue()});
 await p.locator('.econ-card').filter({has:p.getByRole('heading',{name:'钢铁头盔',exact:true})}).getByRole('button',{name:'购买装备'}).click();
 await p.getByText('经营操作结果待确认',{exact:true}).waitFor();assert.equal((await api(0,root+'/economy')).balance,before.balance-2500);
 // Reload remount must verify exactly original request, not create a second one.
 await p.reload();await p.getByRole('button',{name:'进入俱乐部 · 装备经营'}).click();await p.getByText('购买成功：钢铁头盔',{exact:true}).waitFor();assert.equal(tries,2);
 assert.equal((await api(0,root+'/economy')).balance,before.balance-2500);
 assert.equal(errors.length,0,errors.join(';'));console.log('PASS desktop/mobile restore, committed POST response lost, reload and same request ID, no duplicate debit');
}finally{await browser.close()}
