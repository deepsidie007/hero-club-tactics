import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import {fresh} from "./src/hex.ts";
import {map} from "./src/catalog.ts";
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true}),pos=(q,r)=>map.tiles.findIndex(t=>t.q===q&&t.r===r),key="hct.solo.314.candidate.v1";
try{
 for(const reducedMotion of ["no-preference","reduce"]){
 const s=fresh("river");for(const u of s.units){u.pos=-1;u.protection=false}
 const a=s.units[2],t=s.units[5];a.pos=pos(0,0);a.ap=8;a.moves=4;t.pos=pos(1,0);t.hp=1;s.order=[2,5];s.history=[[],[]];
 const p=await b.newPage({viewport:{width:1440,height:900},reducedMotion}),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify({side:1,battle:s})]);
 await p.goto("http://127.0.0.1:5176/?solo=1");const svg=p.locator(".tactics-svg");await svg.waitFor();
 const sprite=svg.locator('[data-hero="2"] [data-sprite-anchor="20,37"]');assert.ok(Math.abs(Number(await sprite.getAttribute("y"))+64*37/40-11)<.01);
 await svg.locator('[role=button][data-cell="'+t.pos+'"]').press("Enter");await p.getByRole("button",{name:"普攻 · 2",exact:true}).click();
 const death=svg.locator('[data-sprite-pose="death"]');await death.waitFor({timeout:3000,state:"attached"});
 if(reducedMotion==="reduce")assert.equal(await death.getAttribute("data-sprite-frame"),"14");
 else await p.waitForFunction(()=>document.querySelector('[data-sprite-pose="death"]')?.getAttribute("data-sprite-frame")==="14",{},{timeout:2000});
 assert.deepEqual(errors,[]);await p.close();
 }
 console.log("Anchored atlas and actual lethal attack, reduced-motion down pose passed");
}finally{await b.close()}
