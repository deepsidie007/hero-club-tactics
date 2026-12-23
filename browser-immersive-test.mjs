import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import {map} from "./src/catalog.ts";
import {fresh} from "./src/hex.ts";
import {view} from "./src/hex.ts";
import {moveHint} from "./src/battleMapMath.ts";
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const pos=(q,r)=>map.tiles.findIndex(t=>t.q===q&&t.r===r);
const key="hct.solo.302.v1";const errors=[];
const s=fresh("frontier");for(const u of s.units)u.pos=-1;
const a=s.units[2];a.pos=pos(-1,-1);a.ap=8;a.moves=4;a.protection=false;s.order=[2];s.history=[[],[]];
s.units[5].pos=pos(0,-1);s.units[5].protection=false;
const dest=map.tiles.findIndex((t,i)=>moveHint(view(s,1),i));
async function pageFor(width,height){
 const p=await browser.newPage({viewport:{width,height}});p.on("pageerror",e=>errors.push(e.message));
 await p.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify({side:1,battle:s})]);await p.goto("http://127.0.0.1:5176/?solo=1");await p.locator(".tactics-svg").waitFor();await p.waitForTimeout(400);return p;
}
try{
 const p=await pageFor(1440,900),svg=p.locator(".tactics-svg"),cell=k=>svg.locator(`[role=button][data-cell="${k}"]`);
 let box=await svg.boundingBox();if(box.width!==1440||box.height!==900)throw Error("not full viewport "+JSON.stringify(box));
 if(await p.getByRole("dialog",{name:"人物操作"}).count())throw Error("initial view not clean");
 await p.screenshot({path:"/tmp/immersive-clean.png"});
 await cell(dest).hover();await p.getByRole("tooltip").waitFor();await cell(dest).click();
 const command=p.getByRole("dialog",{name:"人物操作"});await command.waitFor();
 if(!await p.getByRole("button",{name:/^移动( · .* AP)?$/}).isEnabled())throw Error("move disabled");
 await p.screenshot({path:"/tmp/immersive-command.png"});
 await p.getByRole("button",{name:"显示技能范围"}).click();if(!await svg.locator('polygon[stroke="#dfb3ff"]').count())throw Error("missing skill highlight");
 await p.getByRole("button",{name:"隐藏范围"}).click();
 await cell(s.units[5].pos).press("Enter");
 await p.locator(".target-damage").waitFor();if(!await p.getByRole("button",{name:"普攻 · 2",exact:true}).isEnabled())throw Error("attack unavailable");
 await p.getByRole("button",{name:"普攻 · 2",exact:true}).click();
 let attackSave=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);if(attackSave.battle.units[5].hp>=s.units[5].hp)throw Error("attack did not apply");
 await cell(dest).press("Enter");
 await p.getByRole("button",{name:/^移动( · .* AP)?$/}).click();
 const saved=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);if(saved.battle.units[2].pos!==dest)throw Error("movement incorrect");
 await p.getByRole("button",{name:"行动英雄详情"}).click();await p.getByRole("dialog",{name:"英雄详情"}).waitFor();await p.screenshot({path:"/tmp/immersive-detail.png"});await p.keyboard.press("Escape");await p.getByRole("button",{name:"关闭人物操作"}).click();
 await p.getByRole("button",{name:"阵容",exact:true}).click();await p.getByRole("dialog",{name:"双方阵容"}).waitFor();await p.keyboard.press("Escape");
 await p.getByRole("button",{name:"战报",exact:true}).click();await p.getByRole("dialog",{name:"战况记录"}).waitFor();await p.keyboard.press("Escape");
 await p.getByRole("button",{name:"地图工具"}).click();await p.getByRole("button",{name:"战术地图"}).click();await p.getByRole("button",{name:"像素地图"}).click();await p.getByRole("button",{name:"地图工具"}).click();
 await p.getByRole("button",{name:"全屏",exact:true}).click();await p.waitForFunction(()=>!!document.fullscreenElement||!!document.querySelector(".battle-toast"),{},{timeout:5000});if(await p.evaluate(()=>!!document.fullscreenElement)){await p.getByRole("button",{name:"退出全屏"}).click();await p.waitForFunction(()=>!document.fullscreenElement)}else console.log("Native fullscreen not supported in this headless browser; fallback visible");
 await p.getByRole("button",{name:"菜单",exact:false}).first().click();await p.getByRole("dialog",{name:"战场菜单"}).waitFor();await p.keyboard.press("Escape");
 await p.close();
 const m=await pageFor(390,844);box=await m.locator(".tactics-svg").boundingBox();if(box.width!==390||box.height!==844)throw Error("mobile viewport wrong");
 await m.getByRole("button",{name:"打开人物操作"}).click();await m.getByRole("dialog",{name:"人物操作"}).waitFor();await m.screenshot({path:"/tmp/immersive-mobile.png"});
 await m.getByRole("button",{name:"关闭人物操作"}).click();await m.close();
 if(errors.length)throw Error(errors.join(";"));
 console.log("Full viewport, hover, contextual move, modal, roster, log, map options, browser fullscreen, mobile passed");
}finally{await browser.close()}
