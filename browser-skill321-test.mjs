import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import {fresh} from "./src/hex.ts";
import {defaultBuild} from "./src/growth.ts";
import {map} from "./src/catalog.ts";
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const pos=(q,r)=>map.tiles.findIndex(t=>t.q===q&&t.r===r),key="hct.solo.314.candidate.v1";
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const s=fresh("classic");for(const u of s.units){u.pos=-1;u.protection=false;}
  const a=s.units[2];a.pos=pos(0,0);a.ap=8;a.moves=4;a.build={...defaultBuild(2),level:4,route:0};s.units[5].pos=pos(1,0);s.order=[2,5];s.history=[[],[]];
  const p=await b.newPage({viewport}),errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify({side:1,battle:s})]);
  await p.goto("http://127.0.0.1:5176/?solo=1");const svg=p.locator(".tactics-svg");await svg.waitFor();
  await svg.locator(`[role=button][data-cell="${s.units[5].pos}"]`).press("Enter");
  const dlg=p.getByRole("dialog",{name:"人物操作"});await dlg.waitFor();
  await dlg.getByRole("button",{name:"预览路线范围"}).click();
  assert.ok(await svg.locator("[data-cast-target]").count());assert.equal(await svg.locator("[data-ball-preview]").count(),1);
  await dlg.getByText(/直击预计/).first().waitFor();
  await dlg.getByRole("button",{name:"蓄力射击 · 3 AP"}).click();
  await svg.locator('[data-skill-theme="wind"]').waitFor();assert.equal(await svg.locator('[data-skill-accent="wind"]').count(),1);
  const state=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).battle,key);assert.equal(state.units[2].ap,5);assert.equal(state.units[2].hit,true);
  assert.equal(state.history[0].find(e=>e.kind==="skill").skillLevel,4);
  const box=await svg.boundingBox();assert.equal(box.width,viewport.width);assert.equal(box.height,viewport.height);
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log("Desktop/mobile: route range, direct-hit estimate, authoritative skill animation, stored event and fullscreen passed");
}finally{await b.close()}
