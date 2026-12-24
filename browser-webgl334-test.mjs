import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import {fresh} from "./src/hex.ts";
import {map} from "./src/catalog.ts";
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:[...chromium.args.filter(a=>!a.startsWith("--disable-gpu")&&!a.startsWith("--use-gl")&&!a.startsWith("--use-angle")),"--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"],headless:true});
const key="hct.solo.314.candidate.v1",pos=(q,r)=>map.tiles.findIndex(t=>t.q===q&&t.r===r);
function setup(id){const s=fresh(id);for(const u of s.units){u.pos=-1;u.protection=false}const a=s.units[2],t=s.units[5];a.pos=pos(0,0);a.ap=8;a.moves=4;t.pos=pos(3,-2);s.order=[2,5];s.history=[[],[]];return s;}
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const p=await b.newPage({viewport,reducedMotion:"reduce"}),errors=[];p.on("pageerror",e=>errors.push(e.message));await p.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify({side:1,battle:setup("classic")})]);
  await p.goto("http://127.0.0.1:5176/?solo=1");await p.locator('[data-renderer="webgl"]').waitFor({timeout:20000});
  const canvas=p.locator('[data-webgl-layer="ground"]'),svg=p.locator(".tactics-svg");
  assert.ok(Number(await canvas.getAttribute("data-vertices"))>1000);assert.ok(Number(await p.locator('[data-webgl-layer="units"]').getAttribute("data-vertices"))>=12);assert.ok(Number(await canvas.getAttribute("data-draw-calls"))>1);
  assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector(".tactics-svg [data-terrain-art] image")).opacity),"0");
  await p.screenshot({path:"/tmp/hct334-webgl-"+viewport.width+".png"});
  await p.getByRole("button",{name:"地图工具"}).click();await p.getByLabel("贴图引擎").selectOption("svg");await p.locator('[data-renderer="svg"]').waitFor();
  assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector(".tactics-svg [data-terrain-art] image")).opacity),"1");
  await p.screenshot({path:"/tmp/hct334-svg-"+viewport.width+".png"});
  await p.getByLabel("贴图引擎").selectOption("auto");await p.locator('[data-renderer="webgl"]').waitFor();
  await p.getByRole("button",{name:"战术地图"}).click();await p.locator('[data-renderer="svg"]').waitFor();await p.getByRole("button",{name:"像素地图"}).click();await p.locator('[data-renderer="webgl"]').waitFor();await p.getByRole("button",{name:"地图工具"}).click();
  const vb=await svg.getAttribute("viewBox");await p.getByRole("button",{name:"放大地图"}).click();assert.notEqual(await svg.getAttribute("viewBox"),vb);
  const afterZoom=await svg.getAttribute("viewBox");
  await p.mouse.move(viewport.width/2,viewport.height/2);await p.mouse.down();await p.mouse.move(viewport.width/2+38,viewport.height/2+31,{steps:4});await p.mouse.up();
  assert.notEqual(await svg.getAttribute("viewBox"),afterZoom);
  await p.getByRole("button",{name:"全图",exact:true}).click();
  await svg.locator(`[role=button][data-cell="${pos(0,3)}"]`).click();await p.getByRole("button",{name:"移动 · 3 AP"}).click();
  const state=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).battle,key);assert.equal(state.units[2].pos,pos(0,3));assert.equal(state.units[2].ap,5);
  const lost=await canvas.evaluate(c=>{const gl=c.getContext("webgl"),ext=gl?.getExtension("WEBGL_lose_context");if(!ext)return false;window.restoreGPU=()=>ext.restoreContext();ext.loseContext();return true});
  assert.ok(lost);await p.locator('[data-renderer="svg"]').waitFor();await p.evaluate(()=>window.restoreGPU());await p.locator('[data-renderer="webgl"]').waitFor({timeout:20000});
  assert.deepEqual(errors,[]);await p.close();
 }
 const p=await b.newPage();await p.addInitScript(([k,v])=>{localStorage.setItem(k,v);const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){if(type==="webgl")return null;return original.call(this,type,...args)}},[key,JSON.stringify({side:1,battle:setup("classic")})]);await p.goto("http://127.0.0.1:5176/?solo=1");
 await p.locator('[data-renderer-status="svg"]').waitFor();assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector(".tactics-svg [data-terrain-art] image")).opacity),"1");await p.close();
 for(const id of ["river","ruins","grove","frontier","duel","duelGrove","arena5","arena5Grove"]){
  const page=await b.newPage({viewport:{width:1280,height:800},reducedMotion:"reduce"});await page.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify({side:1,battle:setup(id)})]);
  await page.goto("http://127.0.0.1:5176/?solo=1");await page.locator('[data-renderer="webgl"]').waitFor({timeout:20000});
  const counts=await page.evaluate(()=>({tiles:document.querySelectorAll(".tactics-svg [data-terrain-art]").length,verts:Number(document.querySelector('[data-webgl-layer="ground"]').dataset.vertices)}));
  assert.ok(counts.verts>=12*counts.tiles);await page.close();
 }
 console.log("PASS all nine maps in WebGL; actual WebGL draw calls, desktop/mobile, SVG switch, tactical map, zoom, movement, context loss/restoration, no-WebGL fallback");
}finally{await b.close()}
