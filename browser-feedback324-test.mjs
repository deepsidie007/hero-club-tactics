import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import {fresh} from "./src/hex.ts";
import {map} from "./src/catalog.ts";
import {defaultBuild} from "./src/growth.ts";
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true}),pos=(q,r)=>map.tiles.findIndex(t=>t.q===q&&t.r===r);
const key="hct.solo.314.candidate.v1";
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const s=fresh("river");for(const u of s.units){u.pos=-1;u.protection=false}const a=s.units[2],t=s.units[5];a.pos=pos(0,0);a.ap=8;a.moves=4;a.shield=7;a.guard=true;t.pos=pos(1,0);a.build={...defaultBuild(2),equipment:{items:{戒指:{name:"暴击之戒",unlocked:0,level:0}}}};s.order=[2,5];s.history=[[],[]];
  const p=await b.newPage({viewport}),errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify({side:1,battle:s})]);
  await p.goto("http://127.0.0.1:5176/?solo=1");const svg=p.locator(".tactics-svg");await svg.waitFor();
  await svg.locator('[data-status-badges="2"]').waitFor();assert.ok((await svg.locator('[data-status-badges="2"]').getAttribute("aria-label")).includes("护盾 7"));
  for(const state of ["portal","trap","ready"])await svg.locator('[data-feature-state="'+state+'"]').first().waitFor();
  await p.getByRole("button",{name:"地图工具"}).click();await p.getByRole("button",{name:"镜头跟随关"}).click();await p.getByRole("button",{name:"地图工具"}).click();
  await p.keyboard.press("1");await p.getByRole("dialog",{name:"人物操作"}).waitFor();await svg.locator("[data-cast-target]").first().waitFor();
  await p.keyboard.press("Escape");await p.keyboard.press("t");let lock=svg.locator("[data-target-lock]");
  // Cycle until a visible hero, not a wall, is selected.
  for(let i=0;i<8&&await lock.count()===0;i++)await p.keyboard.press("t");
  await lock.waitFor();assert.equal(await lock.getAttribute("data-target-lock"),"5");
  await p.evaluate(()=>{Math.random=()=>0});
  await p.getByRole("button",{name:"普攻 · 2",exact:true}).click();
  await svg.locator("[data-critical=true]").waitFor({timeout:3000});
  assert.ok((await svg.locator("[data-critical=true]").textContent()).includes("暴击"));
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log("Desktop/mobile: feature states, shield badges, skill shortcuts, target lock and actual critical feedback passed");
}finally{await b.close()}
