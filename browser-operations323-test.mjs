import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import {fresh} from "./src/hex.ts";
import {map} from "./src/catalog.ts";
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const pos=(q,r)=>map.tiles.findIndex(t=>t.q===q&&t.r===r),key="hct.solo.314.candidate.v1";
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const s=fresh("duel");for(const u of s.units){u.pos=-1;u.protection=false;}const a=s.units[2];a.pos=pos(0,0);a.ap=8;a.moves=4;s.units[5].pos=pos(0,3);s.order=[2,5];s.history=[[],[]];
  const p=await b.newPage({viewport}),errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify({side:1,battle:s})]);
  await p.goto("http://127.0.0.1:5176/?solo=1");const svg=p.locator(".tactics-svg");await svg.waitFor();
  await p.getByRole("button",{name:"自选路线",exact:true}).click();
  const cell=k=>svg.locator(`[role=button][data-cell="${k}"]`);
  for(const k of [pos(1,0),pos(1,1),pos(0,2)])await cell(k).press("Enter");
  const dlg=p.getByRole("dialog",{name:"人物操作"});await dlg.getByText("3 格 · 3 AP",{exact:true}).waitFor();
  await dlg.getByRole("button",{name:"撤回一步"}).click();await dlg.getByText("2 格 · 2 AP",{exact:true}).waitFor();
  await cell(pos(0,2)).press("Enter");await dlg.getByRole("button",{name:"预览移动后攻击与技能"}).click();
  await svg.locator("[data-post-attack]").first().waitFor();
  await dlg.getByRole("button",{name:"移动 · 3 AP"}).click();
  const stored=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).battle,key);
  assert.equal(stored.units[2].pos,pos(0,2));assert.equal(stored.units[2].ap,5);assert.deepEqual(stored.history[0].filter(e=>e.kind==="move"&&e.actor===2).map(e=>e.to),[pos(1,0),pos(1,1),pos(0,2)]);
  await p.getByRole("button",{name:"地图工具"}).click();await p.getByLabel("动画速度").selectOption("0");
  await p.getByRole("button",{name:"地图工具"}).click();
  await p.keyboard.press("Escape");
  const goal=pos(-1,2);console.log("quick movement",viewport);await cell(goal).locator("polygon").first().dblclick({force:true,delay:35});
  await p.waitForFunction(([k,g])=>JSON.parse(localStorage.getItem(k)).battle.units[2].pos===g,[key,goal],{timeout:5000});
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log("Desktop/mobile: manual detour, undo, post-move preview, animation skip and double-click movement passed");
}finally{await b.close()}
