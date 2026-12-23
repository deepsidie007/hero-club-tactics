import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import {map} from "./dist-server/catalog.js";
import {fresh} from "./dist-server/hex.js";
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const pos=(q,r)=>map.tiles.findIndex(t=>t.q===q&&t.r===r);
const errors=[];
const key="hct.solo.302.v1";
async function scenario(q,r,adjust){
 const s=fresh("river");for(const u of s.units)u.pos=-1;
 const u=s.units[2];u.pos=pos(q,r);u.ap=8;u.moves=4;u.protection=false;s.order=[2];s.history=[[],[]];
 adjust?.(s);
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 page.on("pageerror",e=>errors.push(e.message));
 await page.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify({side:1,battle:s})]);
 await page.goto("http://127.0.0.1:5176/?solo=1");
 await page.locator(".tactics-svg").waitFor();
 return page;
}
const choose=(p,q,r)=>p.locator(`.tactics-svg [role="button"][data-cell="${pos(q,r)}"]`).press("Enter");
try{
 const p=await scenario(-1,-1,s=>s.objects.find(f=>f.pos===pos(-1,-2)).hp=1);
 await choose(p,-1,-2);
 if(!(await p.locator(".feature-detail").innerText()).includes("石墙"))throw Error("missing wall");
 if(await p.getByRole("button",{name:/^移动( · .* AP)?$/}).isEnabled())throw Error("wall move enabled");
 await p.getByRole("button",{name:"普攻 · 2",exact:true}).click();
 await choose(p,-1,-2);
 if(!(await p.locator(".feature-detail").innerText()).includes("已摧毁"))throw Error("wall not destroyed");
 if(!(await p.getByRole("button",{name:/^移动( · .* AP)?$/}).isEnabled()))throw Error("rubble impassable");
 await p.screenshot({path:"/tmp/map-305.png",fullPage:true});
 await p.close();
 const t=await scenario(-3,2);
 await choose(t,-3,2);
 await t.getByRole("button",{name:"传送 · 2",exact:true}).click();
 await t.locator(".journal-portal").first().waitFor();
 let saved=await t.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);if(saved.battle.units[2].pos!==pos(3,-2)||saved.battle.units[2].ap!==6)throw Error("bad portal");
 await t.getByLabel("选择竞技地图").selectOption("1");
 t.once("dialog",d=>d.accept());
 await t.getByRole("button",{name:"开启所选地图"}).click();
 await t.getByText("断垣遗迹",{exact:true}).last().waitFor();
 saved=await t.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);if(saved.battle.mapId!=="ruins")throw Error("map did not change");
 await t.close();
 const sp=await scenario(0,-3,s=>s.units[2].hp=50);await choose(sp,0,-3);
 await sp.getByRole("button",{name:"圣泉治疗 · 2",exact:true}).click();
 saved=await sp.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);if(saved.battle.units[2].hp!==62)throw Error("bad spring");
 await sp.close();
 if(errors.length)throw Error(errors.join(";"));console.log("browser map tests passed")
}finally{await browser.close()}
