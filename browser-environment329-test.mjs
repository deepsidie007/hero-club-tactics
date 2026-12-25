import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import {fresh} from "./src/hex.ts";
import {MAPS,onBoard} from "./src/mapFeatures.ts";
import {map} from "./src/catalog.ts";
import {environmentTheme} from "./src/environment329.ts";
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true}),key="hct.solo.314.candidate.v1",pos=(q,r)=>map.tiles.findIndex(t=>t.q===q&&t.r===r);
try{
 for(const id of ["river","ruins","grove","frontier","duel","duelGrove","arena5","arena5Grove","classic"]){
 const s=fresh(id);for(const u of s.units){u.pos=-1;u.protection=false} s.units[2].pos=pos(0,0);s.units[2].ap=8;s.units[2].moves=4;s.units[5].pos=pos(0,3);s.order=[2,5];s.history=[[],[]];
 for(const f of s.objects)if(f.kind==="wall")f.hp=8;
 const p=await browser.newPage({viewport:id==="grove"?{width:390,height:844}:{width:1440,height:900},reducedMotion:"reduce"}),errors=[],bad=[];
 p.on("pageerror",e=>errors.push(e.message));p.on("response",r=>{if(r.url().includes("/art/")&&r.status()>=400)bad.push(r.url())});
 await p.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify({side:1,battle:s})]);await p.goto("http://127.0.0.1:5176/?solo=1");
 const svg=p.locator(".tactics-svg");await svg.waitFor();
 const t=environmentTheme(id),board=p.locator("[data-environment-theme]");assert.equal(await board.getAttribute("data-environment-theme"),t);
 const cells=svg.locator("[role=button][data-cell]");assert.equal(await cells.count(),MAPS[id].tiles.filter((_,k)=>onBoard(id,k)).length);
 assert.equal(await svg.locator("[data-terrain-art] image").first().getAttribute("href"),"/art/v345/"+t+".png");
 if(!id.startsWith("duel")){assert.equal(await svg.locator('[data-altar-cell="core"]').count(),1);assert.equal(await svg.locator('[data-altar-cell="ring"]').count(),6);assert.equal((await svg.locator("[data-shore-edge]").count())>0,MAPS[id].tiles.some(t=>t.terrain==="深水"))}
 if(["river","ruins","grove","frontier"].includes(id))assert.ok(await svg.locator('[data-object-variant="wallCritical"]').count()>0);
 if(["river","grove","ruins","frontier"].includes(id))await p.screenshot({path:"/tmp/hct329-"+id+".png"});
 if(id==="river"){await p.getByRole("button",{name:"地图工具"}).click();await p.getByRole("button",{name:"战术地图"}).click();assert.equal(await svg.locator("[data-terrain-art]").count(),0);await p.getByRole("button",{name:"像素地图"}).click();assert.ok(await svg.locator("[data-terrain-art]").count()>0)}
 assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);await p.close();
 }
 console.log("All nine map IDs, four themes, cell counts, altar, shore, damaged wall, tactical toggle and asset loading passed");
}finally{await browser.close()}
