import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const p=await b.newPage({viewport}),errors=[],writes=[];p.on("pageerror",e=>errors.push(e.message));
 let worlds=[{id:"one",name:"独立测试世界",club:"青锋",slot:1,players:1,operating:500,draft:600},{id:"two",name:"双人测试世界",club:"青锋",slot:1,players:2,operating:500,draft:600}];
 await p.route("**/api/**",async r=>{const path=new URL(r.request().url()).pathname.slice(5);let data;
 if(path==="me")data={username:"manager"};else if(path==="worlds")data=worlds;else if(path.endsWith("/delete")){
 const req=r.request().postDataJSON(),id=path.split("/")[1];writes.push([id,req]);const w=worlds.find(x=>x.id===id);
 if(req.action==="cancel"){w.deleteMine=false;data={status:"cancelled"}}else if(w.players===1){worlds=worlds.filter(x=>x.id!==id);data={status:"deleted"}}else{w.deleteMine=true;data={status:"pending"}}
 }else data={};
 await r.fulfill({status:200,contentType:"application/json",body:JSON.stringify(data)});});
 await p.goto("http://127.0.0.1:5176/");const first=p.locator(".club-world-card").filter({hasText:"独立测试世界"}),second=p.locator(".club-world-card").filter({hasText:"双人测试世界"});
 await first.getByRole("button",{name:"删除世界"}).click();const dlg=p.getByRole("dialog");await dlg.getByRole("button",{name:"取消",exact:true}).click();assert.equal(writes.length,0);
 await first.getByRole("button",{name:"删除世界"}).click();assert.equal(await dlg.getByRole("button",{name:"确认删除世界"}).isDisabled(),true);
 await dlg.getByLabel("确认世界名称").fill("独立测试世界");await dlg.getByRole("button",{name:"确认删除世界"}).click();await first.waitFor({state:"detached"});
 await p.getByLabel("选择世界").selectOption("two");await second.getByRole("button",{name:"删除世界"}).click();await dlg.getByLabel("确认世界名称").fill("双人测试世界");await dlg.getByRole("button",{name:"确认删除申请"}).click();
 await second.getByRole("button",{name:"撤回删除申请"}).click();await dlg.getByRole("button",{name:"确认撤回"}).click();await second.getByRole("button",{name:"删除世界"}).waitFor();
 assert.equal(writes.length,3);assert.deepEqual(errors,[]);await p.close();
 }
 console.log("PASS desktop/mobile deletion confirmation, single world removal, shared request and cancel");
}finally{await b.close()}
