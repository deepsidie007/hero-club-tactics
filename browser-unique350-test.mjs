import assert from 'node:assert/strict';
import chromium from '@sparticuz/chromium';
import {chromium as playwright} from '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import {uniqueSnapshot} from './dist-server/economy.js';
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const world={id:'qa350',name:'唯一装备测试世界',club:'青锋俱乐部',slot:1,players:2,operating:500,draft:600};
const items=[{id:'1',name:'钢铁头盔',state:'owned',owner_id:'b',unlocked:0},{id:'2',name:'破甲战斧',state:'owned',owner_id:'a',unlocked:0},{id:'3',name:'破甲战斧',state:'owned',owner_id:'b',unlocked:0},{id:'4',name:'精钢长剑',state:'system',owner_id:null,unlocked:1,upgrade_paid:1500}];
const auctions=[{name:'静思',id:'auc'}],unique=uniqueSnapshot(world.id,'a',items,auctions);
try{for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const p=await b.newPage({viewport}),errors=[],writes=[];p.on('pageerror',e=>errors.push(e.message));await p.route('**/api/**',async r=>{const path=new URL(r.request().url()).pathname.slice(5);let data,status=200;if(r.request().method()!=='GET')writes.push(path);
 if(path==='me')data={username:'manager'};else if(path==='worlds')data=[world];else if(path.endsWith('/economy'))data={club:'a',clubs:[{id:'a',name:'青锋'},{id:'b',name:'赤羽'}],balance:50000,available:50000,frozen:0,draft:600,period:1,materials:{fragments:20,cores:2},stock:[{name:'破甲战斧',remaining:1}],items:[{id:'2',name:'破甲战斧',unlocked:0,upgrade_paid:0}],listings:[],auctions:[],ledger:[],occupied:unique.filter(v=>!v.unissued).map(v=>v.name),unique};else{status=404;data={error:'unmocked '+path}}await r.fulfill({status,contentType:'application/json',body:JSON.stringify(data)})});
 await p.goto('http://127.0.0.1:5176/');await p.getByRole('button',{name:'进入俱乐部 · 装备经营'}).click();
 const card=name=>p.locator('.econ-card').filter({has:p.getByRole('heading',{name,exact:true})});
 await card('钢铁头盔').waitFor();assert.equal(await card('钢铁头盔').getByRole('button',{name:'已被持有'}).isDisabled(),true);
 assert.ok((await card('精钢长剑').textContent()).includes('回收原件'));assert.equal(await card('精钢长剑').getByRole('button',{name:'购买装备'}).isEnabled(),true);
 await p.getByRole('button',{name:'锻造工坊',exact:true}).click();assert.equal(await card('破甲战斧').getByRole('button',{name:'本世界已发行'}).isDisabled(),true);assert.equal(await card('静思').getByRole('button',{name:'本世界已发行'}).isDisabled(),true);
 await p.getByRole('button',{name:'装备归属图鉴',exact:true}).click();assert.equal(await p.locator('.econ-card').count(),72);assert.ok((await card('破甲战斧').textContent()).includes('己方 1件 · 对方 1件 · 历史重复'));assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);await p.close();
}console.log('desktop/mobile: 72 public ownership cards, legacy count, store and forge blocked states, recycled gear, no writes passed')}finally{await b.close()}
