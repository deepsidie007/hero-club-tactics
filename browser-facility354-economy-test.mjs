import assert from 'node:assert/strict';
import chromium from '@sparticuz/chromium';
import {chromium as playwright} from '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import {benefitsForLevels,equipmentUpgradeQuote} from './dist-server/facilityBenefits354.js';
import {itemRule,money} from './dist-server/economyClient.js';
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const world={id:'qa354',name:'强化优惠测试世界',club:'青锋俱乐部',slot:1,players:2,operating:500,draft:600};
const name='钢铁头盔',rule=itemRule(name),benefits=benefitsForLevels({forge:4}),fee=equipmentUpgradeQuote(rule.price,1,benefits),id='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
try{for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 let paid=0,level=0,balance=50000,writes=0;const p=await b.newPage({viewport}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/api/**',async r=>{const path=new URL(r.request().url()).pathname.slice(5);let data,status=200;
 if(path==='me')data={username:'manager'};else if(path==='worlds')data=[world];else if(path.endsWith('/economy')){
 if(r.request().method()==='POST'){const x=r.request().postDataJSON();assert.equal(x.action,'upgrade');assert.equal(x.id,id);level++;paid+=fee;balance-=fee;writes++}
 data={club:'a',clubs:[{id:'a',name:'青锋'},{id:'b',name:'赤羽'}],facilityBenefits:benefits,balance,available:balance,frozen:0,draft:600,period:1,materials:{fragments:0,cores:0},stock:[],items:[{id,name,unlocked:level,upgrade_paid:paid}],listings:[],auctions:[],ledger:[],occupied:[name],unique:[]};
 }else{status=404;data={error:'unmocked'}}await r.fulfill({status,contentType:'application/json',body:JSON.stringify(data)})});
 await p.goto('http://127.0.0.1:5177/');await p.getByRole('button',{name:'进入俱乐部 · 装备经营'}).click();await p.getByRole('button',{name:/我的仓库/}).click();await p.getByRole('button',{name:'管理装备'}).click();const d=p.getByRole('dialog',{name:'管理装备'});
 await d.getByText('装备工坊强化费 −15% · 购买、改造、锻造原价不变').waitFor();const btn=d.getByRole('button',{name:/强化至 \+1/});assert.match(await btn.textContent(),new RegExp(String(Number(money(fee))).replace('.','\\.')));assert.equal(writes,0);await btn.click();await d.getByRole('heading',{name:name+' +1'}).waitFor();assert.equal(paid,fee);assert.equal(balance,50000-fee);assert.equal(writes,1);assert.deepEqual(errors,[]);await p.close();
}console.log('desktop/mobile equipment discount price and paid strengthening passed')}finally{await b.close()}
