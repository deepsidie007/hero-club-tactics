import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import {fresh} from "./src/hex.ts";
import {map} from "./src/catalog.ts";
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true}),pos=(q,r)=>map.tiles.findIndex(t=>t.q===q&&t.r===r),key="hct.solo.314.candidate.v1";
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const s=fresh("river");for(const u of s.units){u.pos=-1;u.protection=false}
 const a=s.units[2],e=s.units[5];a.pos=pos(0,0);a.ap=8;a.moves=4;e.pos=pos(0,3);s.order=[2,5];s.history=[[],[]];
 // more visible units to inspect variety but not blocking the route
 s.units[0].pos=pos(-2,0);s.units[7].pos=pos(-1,1);
 const p=await b.newPage({viewport}),errors=[],bad=[];p.on("pageerror",e=>errors.push(e.message));p.on("response",r=>{if((r.url().includes("/art/v325/")||r.url().includes("/art/v327/"))&&r.status()>=400)bad.push(r.url())});
 await p.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify({side:1,battle:s})]);await p.goto("http://127.0.0.1:5176/?solo=1");
 const svg=p.locator(".tactics-svg");await svg.waitFor();await svg.locator('[data-terrain-art="平原"]').first().waitFor();await svg.locator('[data-object-art="altar"]').first().waitFor();
 const hero=svg.locator('[data-hero="2"] [data-sprite-pose="idle"]');await hero.waitFor();assert.ok((await hero.locator("image").getAttribute("href")).startsWith("/art/v327/atlas/"));const start=await hero.getAttribute("data-sprite-frame");await p.waitForFunction(v=>document.querySelector('[data-hero="2"] [data-sprite-pose="idle"]')?.getAttribute("data-sprite-frame")!==v,start);
 await p.screenshot({path:"/tmp/hct327-"+viewport.width+".png"});
 const dest=pos(1,0);await svg.locator('[role=button][data-cell="'+dest+'"]').press("Enter");await p.getByRole("button",{name:"移动 · 1 AP",exact:true}).click();
 await svg.locator('[data-moving-unit="2"] [data-sprite-pose="walk"]').waitFor({timeout:3000});assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
 await p.close();
 }
 console.log("Desktop/mobile pixel atlas, animated idle and walk, terrain/objects and movement passed");
}finally{await b.close()}
