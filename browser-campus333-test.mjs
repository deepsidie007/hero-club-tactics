import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const world={id:"qa333",name:"双人战棋测试世界",club:"青锋俱乐部",slot:1,players:2,operating:500,draft:600};
const data={...world,formalEnabled:false,wallet:{balance:50000,available:47000,frozen:3000,draft:600,items:3,fragments:4,cores:1},trial:{exists:true,number:1,phase:"赛季进行中",heroes:[{id:0,level:2},{id:12,level:3}],completed:3,points:6,cash:490,draft:350,champions:0,shared:0,archived:0},formal:null};
try {
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const p=await b.newPage({viewport}),errors=[],bad=[],writes=[];let reads=0;p.on("pageerror",e=>errors.push(e.message));p.on("response",r=>{if(r.url().includes("/art/")&&r.status()>=400)bad.push(r.url())});
 await p.route("**/api/**",async r=>{const path=new URL(r.request().url()).pathname.slice(5);let payload,status=200;if(r.request().method()!=="GET")writes.push(path);
 if(path==="me")payload={username:"manager"};else if(path==="worlds")payload=[world];else if(path.endsWith("/club-overview")){payload=data;reads++}else if(path.endsWith("/economy"))payload={balance:50000,available:47000,frozen:3000,draft:600,materials:{fragments:4,cores:1},period:1,stock:[],items:[],occupied:[],auctions:[],listings:[],ledger:[],clubs:[{id:"a",name:world.club}],club:"a"};else{status=404;payload={error:"unmocked "+path}}
 await r.fulfill({status,contentType:"application/json",body:JSON.stringify(payload)});
 });
 await p.goto("http://127.0.0.1:5176/");await p.getByRole("button",{name:"进入俱乐部总部"}).click();await p.getByText("470 G",{exact:true}).first().waitFor();
 assert.equal(await p.locator(".campus-building333").count(),6);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await p.screenshot({path:"/tmp/hct333-campus-"+viewport.width+".png",fullPage:true});
 for(const name of ["俱乐部总部","英雄训练场","装备工坊","战术研究院","医疗中心","荣誉殿堂"]){
 await p.getByRole("button",{name:name+"详情",exact:true}).click();const d=p.getByRole("dialog");await d.waitFor();
 await d.getByRole("button",{name:"Lv.4",exact:true}).click();assert.equal(await d.getByRole("button",{name:"已达展示上限"}).isDisabled(),true);await d.getByRole("button",{name:"Lv.2",exact:true}).click();
 await d.getByRole("button",{name:"模拟升一级"}).click();assert.equal(await d.getByRole("button",{name:"Lv.3",exact:true}).getAttribute("aria-pressed"),"true");await d.getByRole("button",{name:"关闭详情 ×"}).click();
 }
 await p.getByRole("button",{name:"俱乐部总部详情",exact:true}).click();let d=p.getByRole("dialog");await d.getByRole("button",{name:"Lv.3",exact:true}).click();
 await d.getByLabel("预估总费用").fill("120");await d.getByLabel("假设每场净收益").fill("20");await d.getByText("80 G",{exact:true}).waitFor();
 await p.screenshot({path:"/tmp/hct333-dialog-"+viewport.width+".png"});
 await d.getByRole("button",{name:"保存升级预案（仅本次页面）"}).click();
 await p.getByText("350 G",{exact:true}).waitFor();await p.getByText("80 G",{exact:true}).waitFor();
 await p.getByRole("button",{name:"刷新总览"}).click();await p.getByRole("button",{name:"清空预案"}).click();assert.equal(await p.getByRole("button",{name:"清空预案"}).isDisabled(),true);
 await p.getByRole("button",{name:"装备工坊详情",exact:true}).click();await p.getByRole("button",{name:"进入锻造工坊"}).click();await p.getByRole("heading",{name:"锻造装备"}).waitFor();await p.getByRole("button",{name:"返回总部"}).click();await p.getByRole("heading",{name:"青锋俱乐部 · 俱乐部总部"}).waitFor();
 assert.ok(reads>=2);assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);assert.deepEqual(writes,[]);await p.close();
 }
 console.log("Desktop/mobile campus, 24 levels, planning, separate wallets, navigation and no writes passed");
}finally{await b.close()}
