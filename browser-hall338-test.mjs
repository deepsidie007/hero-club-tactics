import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try{
 for(const viewport of [{width:1440,height:900},{width:1366,height:768},{width:390,height:844}]){
 const p=await b.newPage({viewport}),errors=[],bad=[];p.on("pageerror",e=>errors.push(e.message));p.on("response",r=>{if(r.url().includes("/art/")&&r.status()>=400)bad.push(r.url())});
 await p.route("**/api/me",r=>r.fulfill({status:401,contentType:"application/json",body:'{"error":"login"}'}));
 await p.goto("http://127.0.0.1:5176/");const c=p.locator(".hall338 canvas");await c.locator("xpath=..").waitFor();await p.waitForFunction(()=>document.querySelector(".hall338 canvas")?.dataset.ready==="true");
 const sample=()=>c.evaluate(el=>JSON.parse(el.dataset.actors));
 let a=await sample();assert.equal(a.length,4);await p.screenshot({path:"/tmp/hct338-"+viewport.width+".png"});
 await p.waitForTimeout(1100);let z=await sample();assert.ok(a.some(x=>Math.abs(x.x-z.find(y=>y.key===x.key).x)>.0001));assert.ok([...a,...z].some(x=>x.pose==="idle"));assert.ok([...a,...z].some(x=>x.pose==="walk"));assert.ok([...a,...z].some(x=>x.frame>=2));
 const hash=()=>c.evaluate(el=>el.toDataURL());const h1=await hash();await p.waitForTimeout(650);assert.notEqual(await hash(),h1);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollHeight<=innerHeight&&document.documentElement.scrollWidth<=innerWidth));
 await p.emulateMedia({reducedMotion:"reduce"});await p.waitForTimeout(300);const still=await sample(),count=await c.getAttribute("data-draw-count");await p.waitForTimeout(500);assert.deepEqual(await sample(),still);assert.equal(await c.getAttribute("data-draw-count"),count);assert.ok(still.every(x=>x.pose==="idle"&&x.frame===0));
 await p.emulateMedia({reducedMotion:"no-preference"});await p.waitForTimeout(500);assert.notEqual(await c.getAttribute("data-draw-count"),count);
 await p.getByRole("button",{name:"英雄收藏馆",exact:true}).click();await c.waitFor({state:"detached"});await p.getByRole("button",{name:"返回大厅"}).click();await p.waitForFunction(()=>document.querySelector(".hall338 canvas")?.dataset.ready==="true");
 assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);await p.close()
 }
 const p=await b.newPage({viewport:{width:1366,height:768}});await p.route("**/api/me",r=>r.fulfill({status:401,contentType:"application/json",body:'{"error":"login"}'}));await p.route("**/art/v347/guild-hall.webp",r=>r.abort());await p.route("**/art/v338/guild-hall.webp",r=>r.abort());await p.goto("http://127.0.0.1:5176/");await p.locator(".hall338 img").waitFor();await p.waitForFunction(()=>document.querySelector(".hall338 img")?.naturalWidth===400);assert.equal(await p.locator(".hall338 canvas").getAttribute("data-ready"),null);assert.ok(await p.locator(".hall338 img").evaluate(el=>el.complete&&el.naturalWidth===400));await p.close();
 console.log("PASS lobby four moving atlas sprites, idle/turn, canvas updates, reduced motion, remount, fallback, desktop and mobile");
}finally{await b.close()}
