import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import {fresh} from "./src/hex.ts";
import {map} from "./src/catalog.ts";
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:[...chromium.args.filter(a=>!a.startsWith("--disable-gpu")&&!a.startsWith("--use-gl")&&!a.startsWith("--use-angle")),"--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"],headless:true}),pos=(q,r)=>map.tiles.findIndex(t=>t.q===q&&t.r===r),key="hct.solo.314.candidate.v1";
const setup=(moving=false)=>{const s=fresh(moving?"classic":"river");for(const u of s.units){u.pos=-1;u.protection=false}const a=s.units[2],t=s.units[5];a.pos=pos(0,0);a.ap=8;a.moves=4;a.shield=7;t.pos=moving?pos(3,-2):pos(1,0);t.hp=moving?75:1;s.order=[2,5];s.history=[[],[]];return s};
async function pageFor(s,viewport,reducedMotion="no-preference"){const p=await browser.newPage({viewport,reducedMotion}),errors=[];p.on("pageerror",e=>errors.push(e.message));await p.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify({side:1,battle:s})]);await p.goto("http://127.0.0.1:5176/?solo=1");await p.locator('[data-renderer="webgl"]').waitFor();return {p,errors}}
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const {p,errors}=await pageFor(setup(true),viewport);const svg=p.locator(".tactics-svg");
 await svg.locator('[data-status-aura="shield"]').waitFor();assert.ok(Number(await p.locator('[data-webgl-layer="ground"]').getAttribute("data-glow-points"))>0);
 await p.getByRole("button",{name:"地图工具"}).click();await p.getByLabel("特效表现").selectOption("compact");assert.equal(await svg.locator("[data-status-aura]").count(),0);await p.getByLabel("特效表现").selectOption("full");await p.getByRole("button",{name:"地图工具"}).click();
 const goal=pos(0,3);
 await svg.locator(`[role=button][data-cell="${goal}"]`).press("Enter");await p.getByRole("button",{name:"移动 · 3 AP"}).click();
 await svg.locator('[data-move-trail="4"]').waitFor();await svg.locator('[data-walk-segment]').waitFor();await p.waitForFunction(()=>Number(document.querySelector('[data-walk-segment]')?.getAttribute("data-walk-segment"))>=1);
 const state=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).battle,key);assert.equal(state.units[2].pos,goal);assert.equal(state.units[2].moves,1);assert.equal(state.units[2].ap,5);
 await p.screenshot({path:"/tmp/hct332-move-"+viewport.width+".png"});assert.deepEqual(errors,[]);await p.close();
 }
 for(const reducedMotion of ["no-preference","reduce"]){
 const {p,errors}=await pageFor(setup(),{width:1440,height:900},reducedMotion);const svg=p.locator(".tactics-svg");
 await p.evaluate(()=>{window.fxSeen=[];const seen=new Set();new MutationObserver(()=>{for(const [selector,name] of [['[data-projectile-theme]','projectile'],['[data-impact-ready]','impact'],['[data-preimpact-target]','pretarget'],['[data-sprite-pose="death"]','death']])if(document.querySelector(selector)&&!seen.has(name)){seen.add(name);window.fxSeen.push(name)}}).observe(document.body,{childList:true,subtree:true})});
 await svg.locator(`[role=button][data-cell="${pos(1,0)}"]`).press("Enter");await p.getByRole("button",{name:"普攻 · 2",exact:true}).click();
 await svg.locator('[data-impact-ready]').waitFor();if(reducedMotion==="no-preference")await p.waitForFunction(()=>Number(document.querySelector('[data-webgl-layer="units"]')?.dataset.glowPoints)>0);else assert.equal(Number(await p.locator('[data-webgl-layer="units"]').getAttribute("data-glow-points")),0);if(reducedMotion==="no-preference"){const sequence=await p.evaluate(()=>window.fxSeen);assert.ok(sequence.indexOf("projectile")>=0&&sequence.indexOf("projectile")<sequence.indexOf("impact"));assert.ok(sequence.includes("pretarget"))}else assert.equal(await svg.locator('[data-projectile-theme]').count(),0);
 await svg.locator('[data-sprite-pose="death"]').waitFor();await p.screenshot({path:"/tmp/hct332-hit-"+reducedMotion+".png"});assert.deepEqual(errors,[]);await p.close();
 }
 const {p,errors}=await pageFor(setup(),{width:1440,height:900});const svg=p.locator(".tactics-svg");
 await p.getByRole("button",{name:"地图工具"}).click();await p.getByLabel("动画速度").selectOption("0");await p.getByRole("button",{name:"地图工具"}).click();
 await svg.locator(`[role=button][data-cell="${pos(1,0)}"]`).press("Enter");await p.getByRole("button",{name:"普攻 · 2",exact:true}).click();assert.equal(await svg.locator(".battle-fx").count(),0);
 assert.equal(await svg.locator('[data-status-aura]').count(),0);assert.deepEqual(errors,[]);await p.close();
 for(const [kind,q,r,button] of [["portal",-3,2,"传送 · 2"],["spring",0,-3,"圣泉治疗 · 2"],["wall",-1,-1,"普攻 · 2"]]){
  const s=setup();s.units[2].pos=pos(q,r);s.units[2].hp=50;s.units[5].pos=pos(2,1);s.units[5].hp=75;
  if(kind==="wall")s.objects.find(f=>f.pos===pos(-1,-2)).hp=1;
  const {p,errors}=await pageFor(s,{width:1440,height:900});const svg=p.locator(".tactics-svg");
  await svg.locator(`[role=button][data-cell="${kind==="wall"?pos(-1,-2):pos(q,r)}"]`).press("Enter");await p.getByRole("button",{name:button,exact:true}).click();
  await svg.locator(kind==="wall"?'[data-wall-collapse]':`[data-feature-fx="${kind}"]`).waitFor();
  const state=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).battle,key);
  if(kind==="portal")assert.equal(state.units[2].pos,pos(3,-2));if(kind==="spring")assert.equal(state.units[2].hp,62);if(kind==="wall")assert.equal(state.objects.find(f=>f.pos===pos(-1,-2)).hp,0);
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log("PASS: desktop/mobile continuous 3-step move; projectile precedes impact/kill; status, compact, off, reduced motion, portal, spring, wall collapse");
}finally{await browser.close()}
