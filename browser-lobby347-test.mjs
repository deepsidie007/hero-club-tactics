import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const world={id:"qa347",name:"英雄竞技世界",club:"青锋俱乐部",slot:1,players:2,operating:500,draft:600};
try{
 for(const viewport of [{width:1600,height:900},{width:1440,height:900},{width:1366,height:768},{width:390,height:844},{width:360,height:640}]){
  const p=await b.newPage({viewport}),errors=[],bad=[];p.on("pageerror",e=>errors.push(e.message));p.on("response",r=>{if(r.url().includes("/art/")&&r.status()>=400)bad.push(r.url())});
  await p.route("**/api/**",r=>{const path=new URL(r.request().url()).pathname;return r.fulfill({status:200,contentType:"application/json",body:JSON.stringify(path==="/api/me"?{username:"manager"}:path==="/api/worlds"?[world]:{})})});
  await p.goto("http://127.0.0.1:5176/");await p.locator(".club-world-card").waitFor();
  assert.equal(await p.locator(".lobby347").count(),1);await p.waitForFunction(()=>Array.from(document.querySelectorAll(".lobby-dock336 img")).every(i=>i.complete&&i.naturalWidth===80));assert.deepEqual(await p.locator(".lobby-dock336 img").evaluateAll(x=>x.map(i=>i.getAttribute("src"))),["/art/v347/dock-codex.png","/art/v347/dock-flag.png","/art/v347/dock-helmet.png","/art/v347/dock-balance.png"]);
  if(viewport.height>730)await p.waitForFunction(()=>document.querySelector(".hall338 canvas")?.dataset.ready==="true");
  const layout=await p.evaluate(()=>{const rect=s=>document.querySelector(s).getBoundingClientRect().toJSON();return {doc:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],dock:rect(".lobby-dock336"),world:rect(".lobby-world-detail336"),action:rect(".world-delete-button335"),worldScroll:document.querySelector(".lobby-world-detail336").scrollHeight-document.querySelector(".lobby-world-detail336").clientHeight}});
  assert.ok(layout.doc[0]<=viewport.width&&layout.doc[1]<=viewport.height,JSON.stringify(layout));assert.ok(layout.dock.bottom<=viewport.height+1);if(viewport.width>=801){assert.ok(layout.worldScroll<=2,JSON.stringify(layout));assert.ok(layout.action.bottom<=layout.world.bottom+1,JSON.stringify(layout))}
  await p.screenshot({path:"/tmp/hct347-world-"+viewport.width+".png"});
  await p.getByRole("button",{name:"创建世界"}).click();await p.getByRole("dialog",{name:"创建世界"}).waitFor();await p.getByRole("button",{name:"关闭弹窗"}).click();
  await p.getByRole("button",{name:"加入好友世界"}).click();await p.getByRole("dialog",{name:"加入好友世界"}).waitFor();await p.getByRole("button",{name:"关闭弹窗"}).click();
  await p.getByRole("button",{name:"删除世界",exact:true}).click();await p.getByRole("dialog").waitFor();await p.getByRole("button",{name:"关闭弹窗"}).click();
  await p.getByRole("button",{name:"英雄科技树",exact:true}).click();await p.getByRole("button",{name:"返回大厅"}).click();await p.locator(".lobby347").waitFor();
  assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);console.log("PASS",viewport,layout.worldScroll);await p.close();
 }
}finally{await b.close()}
