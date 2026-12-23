import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const p=await b.newPage({viewport:{width:1440,height:900}});const errors=[];p.on("pageerror",e=>errors.push(e.message));
try{
 await p.goto("http://127.0.0.1:5176/?solo=1");
 await p.locator(".growth-open").first().click();
 const modal=p.getByRole("dialog",{name:"英雄成长"});await modal.waitFor();
 await modal.getByRole("button",{name:/模拟升级/}).click();
 await modal.getByRole("button",{name:"升至Lv.4并选择"}).first().click();
 for(let i=0;i<4;i++)await modal.getByRole("button",{name:/模拟升级/}).click();
 await modal.locator(".growth-attrs").first().getByRole("button",{name:"+",exact:true}).first().click();
 await modal.getByRole("button",{name:"保存方案"}).click();
 await p.reload();await p.locator(".growth-open").first().click();
 if(!await modal.getByText("铁城·岳沉 · Lv.8").count())throw Error("growth not restored");
 await modal.getByRole("button",{name:"保存方案"}).click();
 const cards=p.locator(".draft-hero-wrap>button:first-child");
 for(let i=0;i<3;i++)await cards.nth(i).click();
 await p.getByRole("button",{name:/替补 0\/2/}).click();for(let i=3;i<5;i++)await cards.nth(i).click();
 await p.getByRole("button",{name:"确认阵容 · 开始战斗"}).click();
 await p.locator(".tactics-svg").waitFor();
 const save=await p.evaluate(()=>JSON.parse(localStorage.getItem("hct.solo.314.candidate.v1")));
 if(save.battle.units[0].build.route!==0||save.battle.units[0].build.level!==8||save.battle.units[0].hp!==80)throw Error("growth not applied to battle");
 const box=await p.locator(".tactics-svg").boundingBox();if(box.width!==1440||box.height!==900)throw Error("viewport not preserved");
 if(errors.length)throw Error(errors.join(";"));
 console.log("Growth modal, level, point, reload, lock, HP, full viewport passed");
}finally{await b.close()}
