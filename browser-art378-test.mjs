// Local read-only gallery and local practice with fixture data. No production accounts or API writes.
import assert from "node:assert/strict";
import {chromium} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import {fresh} from "./src/hex.ts";
import {map} from "./src/catalog.ts";
const browser=await chromium.launch({executablePath:process.env.HCT_CHROMIUM??"/usr/bin/chromium",headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const base="http://127.0.0.1:5189/",pos=(q,r)=>map.tiles.findIndex(t=>t.q===q&&t.r===r),key="hct.solo.314.candidate.v1";
try{
 for(const width of [1440,390]){
  const errors=[],missing=[],page=await browser.newPage({viewport:{width,height:width===390?844:900},reducedMotion:"no-preference"});
  page.on("pageerror",e=>errors.push(e.message));page.on("response",r=>{if(r.url().includes("/art/")&&r.status()>=400)missing.push(r.url())});
  await page.route("**/api/me",r=>r.fulfill({status:401,contentType:"application/json",body:'{"error":"login"}'}));
  await page.goto(base);await page.getByRole("button",{name:/英雄收藏馆/}).click();
  const cards=page.locator(".gallery-hero-card");await cards.first().waitFor();assert.equal(await cards.count(),12);
  assert.equal(new Set(await cards.evaluateAll(x=>x.map(c=>c.style.getPropertyValue("--hero-accent")))).size,12);
  await page.screenshot({path:"/tmp/hct378-gallery-"+width+".png"});
  await cards.filter({hasText:"星坠"}).click();const d=page.locator("dialog[open]");
  await d.getByRole("button",{name:"施法",exact:true}).click();
  await d.locator('[data-skill-accent="gravity"]').waitFor({state:"attached"});
  await d.getByRole("button",{name:"攻击",exact:true}).click();
  await d.locator('[data-impact-burst="normal"]').waitFor({state:"attached"});
  await d.getByRole("button",{name:"待机",exact:true}).click();
  assert.equal(await d.evaluate(el=>el.scrollWidth>el.clientWidth),false);assert.ok(await d.locator(".gallery-stage").evaluate(el=>el.clientWidth>el.parentElement.clientWidth*.85));
  await page.screenshot({path:"/tmp/hct378-stage-"+width+".png"});await page.close();
  const state=fresh("classic");for(const u of state.units){u.pos=-1;u.protection=false}
  const a=state.units[2],t=state.units[5];a.pos=pos(0,0);a.ap=8;a.moves=4;a.shield=7;t.pos=pos(1,0);t.hp=1;state.order=[2,5];state.history=[[],[]];
  const p=await browser.newPage({viewport:{width,height:width===390?844:900},reducedMotion:"reduce"});p.on("pageerror",e=>errors.push(e.message));p.on("response",r=>{if(r.url().includes("/art/")&&r.status()>=400)missing.push(r.url())});
  await p.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify({side:1,battle:state})]);
  await p.goto(base+"?solo=1");await p.locator('[data-renderer="webgl"]').waitFor({timeout:30000});
  const hp=p.locator('[data-unit-health="5"]');assert.equal(await hp.getAttribute("data-hp-band"),"critical");
  assert.equal(await p.locator('[data-unit-health="2"] [data-active-marker378]').count(),1);
  await p.screenshot({path:"/tmp/hct378-battle-"+width+".png"});
  await p.getByRole("button",{name:"地图工具"}).click();await p.getByLabel("贴图引擎").selectOption("svg");await p.locator('[data-renderer="svg"]').waitFor();
  assert.equal(await hp.getAttribute("data-hp-band"),"critical");await p.getByLabel("贴图引擎").selectOption("auto");await p.locator('[data-renderer="webgl"]').waitFor({timeout:30000});
  assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);await p.close();console.log("PASS 378 gallery, skill preview, HUD, WebGL/SVG fallback, "+width+"px");
 }
}finally{await browser.close()}
