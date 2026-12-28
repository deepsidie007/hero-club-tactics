import assert from 'node:assert/strict';
import chromium from '@sparticuz/chromium';
import {chromium as playwright} from '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
import {permanentFacilitySnapshot,permanentUpgrade} from './dist-server/facility353.js';
import {facilityTrialSnapshot,facilityUpgrade} from './dist-server/facilityTrial344.js';
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const world={id:'qa353',name:'建设测试世界',club:'青锋俱乐部',slot:1,players:2,operating:500,draft:600};
try{for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 let formal=permanentFacilitySnapshot({},[],50000,3000),trial=facilityTrialSnapshot({hall:3}),writes=0,testWrites=0,errors=[];
 const p=await b.newPage({viewport});p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/api/**',async r=>{const path=new URL(r.request().url()).pathname.slice(5);let payload,status=200;
 if(path==='me')payload={username:'manager'};else if(path==='worlds')payload=[world];
 else if(path.endsWith('/club-overview'))payload={...world,formalEnabled:false,wallet:{...formal.wallet,draft:600,items:3,listed:0,fragments:4,cores:1},facilityPermanent:formal,facilityTest:trial,trial:{exists:false,heroes:[]},permanent:{exists:true,phase:'待开赛',heroes:[{id:0,level:2}],growth:[{id:0,level:2,total:20,earned:20,legacy:0,maxLevel:2,nextXP:60,missing:40,progress:0,nextCost:40}]},formal:null};
 else if(path.endsWith('/facilities')){const x=r.request().postDataJSON();assert.equal(x.confirm,true);const d=permanentUpgrade(formal,x.facility,x.expectedLevel);if(!d.ok){payload={error:d.error};status=409}else{writes++;formal=permanentFacilitySnapshot({...formal.levels,[x.facility]:d.to},[{facility:x.facility,from:d.from,to:d.to,cost:d.cost,at:'now'},...formal.history],d.balance,formal.wallet.frozen);payload=formal}}
 else if(path.endsWith('/facility-test')){const x=r.request().postDataJSON(),d=facilityUpgrade(trial,x.facility,x.expectedLevel);if(!d.ok){payload={error:d.error};status=409}else{testWrites++;trial=facilityTrialSnapshot({...trial.levels,[x.facility]:d.to},[{facility:x.facility,from:d.from,to:d.to,cost:d.cost,at:'now'},...trial.history]);payload=trial}}
 else{status=404;payload={error:'unmocked '+path}}await r.fulfill({status,contentType:'application/json',body:JSON.stringify(payload)});});
 const enter=async()=>{await p.getByRole('button',{name:'进入俱乐部总部'}).click();await p.getByRole('button',{name:'永久建设',exact:true}).waitFor()};
 await p.goto('http://127.0.0.1:5176/');await enter();
 const hall=p.getByRole('button',{name:'俱乐部总部详情',exact:true}),training=p.getByRole('button',{name:'英雄训练场详情',exact:true});const d=p.getByRole('dialog');
 await hall.getByText('已建成 Lv.1').waitFor();await hall.click();
 await d.getByRole('button',{name:'Lv.4',exact:true}).click();await d.getByText('预览 Lv.4：每场常规正式赛 +10 G（未生效）').waitFor();await d.getByRole('button',{name:'科技 Lv.3 建设预算计算'}).click();await d.getByText('需要建筑 Lv.3，达到等级后开放研究工具。预览不会解锁功能。').waitFor();assert.equal(writes,0);
 await d.getByRole('button',{name:'升级至 Lv.2 · 50 G',exact:true}).click();assert.equal(writes,0);await d.getByText(/将从真实经营钱包扣除 50 G/).waitFor();await d.getByRole('button',{name:'确认扣除经营金币'}).click();await d.getByText('升级已保存 · Lv.2').waitFor();assert.equal(formal.wallet.balance,45000);await d.getByText('当前 Lv.2：每场常规正式赛 +3 G').waitFor();
 await d.getByRole('button',{name:'科技 Lv.2 冻结资金报告'}).click();await d.locator('.research-facts345').getByText('420 G',{exact:true}).waitFor();await d.getByRole('button',{name:'关闭详情 ×'}).click();
 await p.getByRole('button',{name:'独立测试',exact:true}).click();await hall.getByText('已建成 Lv.3').waitFor();await hall.click();await d.getByRole('button',{name:'升级至 Lv.4 · 200 G'}).click();await d.getByRole('button',{name:'确认升级（测试）'}).click();await d.getByText('升级已保存 · Lv.4').waitFor();assert.equal(testWrites,1);assert.equal(formal.wallet.balance,45000);await d.getByRole('button',{name:'关闭详情 ×'}).click();
 await p.getByRole('button',{name:'永久建设',exact:true}).click();await hall.getByText('已建成 Lv.2').waitFor();await training.click();await d.getByRole('button',{name:'科技 Lv.1 永久签约阵容'}).click();await d.locator('.research-rows345').getByText(/20 XP/).waitFor();
 await d.getByRole('button',{name:'关闭详情 ×'}).click();await p.reload({waitUntil:'domcontentloaded',timeout:60000});await enter();await hall.getByText('已建成 Lv.2').waitFor();assert.equal(writes,1);assert.equal(trial.levels.hall,4);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);await p.close();
}console.log('desktop/mobile permanent/test independent upgrade, two-step confirmation, XP report, locks and reload passed')}finally{await b.close()}
