import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import {facilityTrialSnapshot,facilityUpgrade} from "./src/facilityTrial344.ts";
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const world={id:"qa345",name:"测试世界",club:"青锋俱乐部",slot:1,players:2,operating:500,draft:600};
const data={...world,formalEnabled:false,wallet:{balance:50000,available:47000,frozen:3000,draft:600,items:3,fragments:4,cores:1},trial:{exists:false,heroes:[],completed:0,points:0,cash:null},formal:null};
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 let state=facilityTrialSnapshot(),requests=new Set(),errors=[],bad=[];
 const p=await b.newPage({viewport});p.on("pageerror",e=>errors.push(e.message));p.on("response",r=>{if(r.url().includes("/art/")&&r.status()>=400)bad.push(r.url())});
 await p.route("**/api/**",async r=>{
 const path=new URL(r.request().url()).pathname.slice(5);let payload,status=200;
 if(path==="me")payload={username:"manager"};else if(path==="worlds")payload=[world];else if(path.endsWith("/club-overview"))payload={...data,facilityTest:state};else if(path.endsWith("/facility-test")){
 const req=r.request().postDataJSON();const result=facilityUpgrade(state,req.facility,req.expectedLevel);
 if(!result.ok){payload={error:result.error};status=409}else{assert.ok(!requests.has(req.requestId));requests.add(req.requestId);state=facilityTrialSnapshot({...state.levels,[req.facility]:result.to},[{facility:req.facility,from:result.from,to:result.to,cost:result.cost,at:"now"},...state.history]);payload=state}
 }else{status=404;payload={error:"unmocked"}}
 await r.fulfill({status,contentType:"application/json",body:JSON.stringify(payload)});
 });
 const enter=async()=>{await p.getByRole("button",{name:"进入俱乐部总部"}).click();await p.getByText("470 G",{exact:true}).first().waitFor()};
 await p.goto("http://127.0.0.1:5176/");await enter();
 const button=p.getByRole("button",{name:"俱乐部总部详情",exact:true});await button.click();const d=p.getByRole("dialog");
 await d.getByRole("button",{name:"Lv.4",exact:true}).click();assert.equal(requests.size,0);
 await d.getByRole("button",{name:"科技 Lv.3 建设预算计算"}).click();
 await d.getByText("需要建筑 Lv.3，达到等级后开放研究工具。预览不会解锁功能。").waitFor();
 assert.equal(await d.getByLabel("目标建筑",{exact:true}).count(),0);
 for(const [level,cost] of [[2,50],[3,100],[4,200]]){
 await d.getByRole("button",{name:"升级至 Lv."+level+" · "+cost+" G",exact:true}).click();
 assert.equal(requests.size,level-2);await d.getByRole("button",{name:"确认升级（测试）"}).click();await d.getByText("升级已保存 · Lv."+level).waitFor();assert.equal(state.levels.hall,level);
 if(level===3){await d.getByLabel("目标建筑",{exact:true}).selectOption("forge");await d.getByLabel("目标建筑等级").selectOption("3");await d.locator(".research-facts345").getByText("150 G",{exact:true}).waitFor();}
 }
 await d.getByRole("button",{name:"科技 Lv.4 全建筑建设规划"}).click();
 await d.locator(".research-facts345").getByText("1750 G",{exact:true}).waitFor();
 assert.equal(state.balance,150);assert.equal(await d.getByText("已达最高等级 Lv.4。").count(),1);
 await d.locator(".facility-research345").scrollIntoViewIfNeeded();await p.screenshot({path:"/tmp/hct345-dialog-"+viewport.width+".png"});await d.getByRole("button",{name:"关闭详情 ×"}).click();
 assert.equal(await button.getByText("已建成 Lv.4").count(),1);
 await p.getByRole("button",{name:"英雄训练场详情",exact:true}).click();
 for(const [level,cost] of [[2,50],[3,100]]){await d.getByRole("button",{name:"升级至 Lv."+level+" · "+cost+" G",exact:true}).click();await d.getByRole("button",{name:"确认升级（测试）"}).click();await d.getByText("升级已保存 · Lv."+level).waitFor()}
 assert.equal(state.balance,0);assert.ok(await d.getByRole("button",{name:"测试资金不足"}).isDisabled());
 await d.getByRole("button",{name:"关闭详情 ×"}).click();await p.getByRole("button",{name:"刷新总览"}).click();await button.getByText("已建成 Lv.4").waitFor();
 await p.reload();await enter();await button.getByText("已建成 Lv.4").waitFor();
 await p.screenshot({path:"/tmp/hct345-campus-"+viewport.width+".png"});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await button.click();await d.getByRole("button",{name:"科技 Lv.4 全建筑建设规划"}).click();await d.locator(".research-facts345").getByText("1600 G",{exact:true}).first().waitFor();
 await d.getByRole("button",{name:"关闭详情 ×"}).click();assert.equal(requests.size,5);assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);await p.close();
 }
 console.log("Desktop/mobile tech-tree locks, budget calculations, instant unlock, persistence and isolated upgrades passed");
}finally{await b.close()}
