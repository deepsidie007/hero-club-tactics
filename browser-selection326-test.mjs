import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import {fresh} from "./src/hex.ts";
import {map} from "./src/catalog.ts";
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const pos=(q,r)=>map.tiles.findIndex(t=>t.q===q&&t.r===r),key="hct.solo.314.candidate.v1";
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const s=fresh("river");for(const u of s.units){u.pos=-1;u.protection=false}const a=s.units[2];a.pos=pos(0,0);a.ap=8;a.moves=4;s.units[5].pos=pos(0,3);s.order=[2,5];s.history=[[],[]];
  const p=await b.newPage({viewport}),errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify({side:1,battle:s})]);
  await p.goto("http://127.0.0.1:5176/?solo=1");const svg=p.locator(".tactics-svg");await svg.waitFor();
  const cells=svg.locator("[role=button][data-cell]");assert.equal(await cells.count(),127);
  const ratios=await cells.evaluateAll(els=>els.map(e=>{const g=e.getBoundingClientRect(),poly=e.querySelector("polygon").getBoundingClientRect();return [g.width/poly.width,g.height/poly.height]}));
  assert.ok(ratios.every(([w,h])=>w<=1.01&&h<=1.01),"atlas must not inflate role bounding rect");
  const dest=pos(1,0),cell=svg.locator(`[role=button][data-cell="${dest}"]`);
  await cell.hover();await p.getByRole("tooltip").waitFor();await cell.press("Enter");
  await p.getByRole("dialog",{name:"人物操作"}).waitFor();const ring=svg.locator('[data-selection-ring="selected"]');assert.equal(await ring.getAttribute("transform"),"scale(.93)");
  assert.equal(await cell.evaluate(el=>getComputedStyle(el).outlineStyle),"none");
  await p.screenshot({path:"/tmp/hct326-"+viewport.width+".png"});
  await p.getByRole("button",{name:"移动 · 1 AP",exact:true}).click();assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).battle.units[2].pos,key),dest);
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log("Desktop/mobile: tile focus bounds match hex, inset selection, no browser rectangle, movement passed");
}finally{await b.close()}
