import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import {fresh} from "./src/hex.ts";
import {defaultBuild} from "./src/growth.ts";
import {map} from "./src/catalog.ts";
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const pos=(q,r)=>map.tiles.findIndex(t=>t.q===q&&t.r===r),key="hct.solo.302.v1";
const errors=[];
try{
 const s=fresh("classic");for(const u of s.units){u.pos=-1;u.protection=false}
 const a=s.units[2];a.pos=pos(0,0);a.ap=8;a.moves=4;a.build={...defaultBuild(2),level:8,route:1};
 s.units[5].pos=pos(1,0);s.units[3].pos=pos(0,1);s.order=[2,5,3];s.history=[[],[]];
 const p=await b.newPage({viewport:{width:1440,height:900}});p.on("pageerror",e=>errors.push(e.message));
 await p.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify({side:1,battle:s})]);
 await p.goto("http://127.0.0.1:5176/?solo=1");const svg=p.locator(".tactics-svg");await svg.waitFor();
 await svg.locator(`[role=button][data-cell="${s.units[5].pos}"]`).press("Enter");
 const dlg=p.getByRole("dialog",{name:"人物操作"});await dlg.waitFor();
 await dlg.getByRole("combobox",{name:"第二攻击目标"}).selectOption(String(s.units[3].pos));
 await dlg.getByRole("button",{name:"风影连射 · 4 AP"}).click();
 const state=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).battle,key);
 if(!state.units[2].hit||state.units[2].ap!==4||state.units[5].hp>=s.units[5].hp||state.units[3].hp>=s.units[3].hp)throw Error("double attack not applied");
 const box=await svg.boundingBox();if(box.width!==1440||box.height!==900)throw Error("map not full viewport");
 if(errors.length)throw Error(errors.join(";"));
 console.log("Two-target popup, independent skill CD, actual combat save, fullscreen passed");
 await p.close();
 const star=fresh("classic");for(const u of star.units){u.pos=-1;u.protection=false}
 const caster=star.units[3];caster.side=1;caster.pos=pos(0,0);caster.ap=8;caster.moves=3;caster.build={...defaultBuild(3),level:8,route:1};star.units[5].pos=pos(1,0);star.units[5].side=2;star.order=[3,5];star.history=[[],[]];
 const q=await b.newPage({viewport:{width:1440,height:900}});q.on("pageerror",e=>errors.push(e.message));
 await q.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify({side:1,battle:star})]);await q.goto("http://127.0.0.1:5176/?solo=1");
 const board=q.locator(".tactics-svg");await board.waitFor();await board.locator(`[role=button][data-cell="${caster.pos}"]`).press("Enter");
 const dialog=q.getByRole("dialog",{name:"人物操作"});await dialog.waitFor();
 const preview=board.locator("[data-ball-preview]");if(await preview.count()!==9)throw Error("initial rhombus wrong");
 const first=await preview.evaluateAll(els=>els.map(x=>x.dataset.ballPreview));
 await dialog.getByRole("combobox",{name:"引斥球轴向"}).selectOption("1");
 const second=await preview.evaluateAll(els=>els.map(x=>x.dataset.ballPreview));if(second.length!==9||JSON.stringify(first)===JSON.stringify(second))throw Error("axis failed");
 await dialog.getByRole("button",{name:"预览19格"}).click();if(await preview.count()!==19)throw Error("collapse preview wrong");
 await dialog.getByRole("button",{name:"预览9格"}).click();
 await dialog.getByRole("button",{name:"引斥球 · 3 AP"}).click();
 const stored=await q.evaluate(k=>JSON.parse(localStorage.getItem(k)).battle,key);if(stored.zones[0].cells.length!==9||stored.units[3].ap!==5||!stored.units[3].hit)throw Error("ball save failed");
 if(errors.length)throw Error(errors.join(";"));
 console.log("Three-axis selection, nine/19 cell preview, delayed zone save passed");
}finally{await b.close()}
