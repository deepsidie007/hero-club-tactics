import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import {fresh} from "./src/hex.ts";
import {map} from "./src/catalog.ts";
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const pos=(q,r)=>map.tiles.findIndex(t=>t.q===q&&t.r===r),key="hct.solo.314.candidate.v1";
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const s=fresh("classic");for(const u of s.units){u.pos=-1;u.protection=false;}
  const a=s.units[2];a.pos=pos(0,0);a.ap=8;a.moves=4;s.units[5].pos=pos(3,-2);s.order=[2,5];s.history=[[],[]];
  const goal=pos(0,3);
  const p=await b.newPage({viewport}),errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify({side:1,battle:s})]);
  await p.goto("http://127.0.0.1:5176/?solo=1");const svg=p.locator(".tactics-svg");await svg.waitFor();
  const cell=svg.locator(`[role=button][data-cell="${goal}"]`);
  assert.equal(await cell.locator("[data-move-ap]").getAttribute("data-move-ap"),"3");
  await cell.press("Enter");
  const dlg=p.getByRole("dialog",{name:"人物操作"});await dlg.waitFor();
  await dlg.getByText("3 格 · 3 AP",{exact:true}).waitFor();
  assert.equal(await svg.locator("[data-route-steps]").getAttribute("data-route-steps"),"3");
  await dlg.getByRole("button",{name:"移动 · 3 AP"}).click();
  const state=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).battle,key);
  assert.equal(state.units[2].pos,goal);assert.equal(state.units[2].ap,5);assert.equal(state.units[2].moves,1);
  assert.equal(state.history[0].filter(e=>e.kind==="move"&&e.actor===2).length,3);
  await svg.locator("[data-walk-segment]").first().waitFor();
  const box=await svg.boundingBox();assert.equal(box.width,viewport.width);assert.equal(box.height,viewport.height);
  await p.getByRole("button",{name:"地图工具"}).click();await p.getByRole("button",{name:"氛围开"}).click();assert.equal(await svg.locator(".altar-glow").count(),0);
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log("Desktop/mobile: 3-cell movement, route AP, actual state, movement playback, optional atmosphere and fullscreen passed");
}finally{await b.close()}
