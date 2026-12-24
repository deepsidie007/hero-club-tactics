import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try{
 for(const width of [1440,390]){
 const p=await browser.newPage({viewport:{width,height:900}}),errors=[],bad=[];
 p.on("pageerror",e=>errors.push(e.message));p.on("response",r=>{if(r.url().includes("/art/")&&r.status()>=400)bad.push(r.url())});
 await p.route("**/api/me",r=>r.fulfill({status:401,contentType:"application/json",body:'{"error":"login"}'}));
 await p.goto("http://127.0.0.1:5176/");
 await p.getByRole("button",{name:/进入英雄收藏馆/}).click();
 assert.equal(await p.locator(".gallery-hero-card").count(),12);
 await p.screenshot({path:"/tmp/hct331-wall-"+width+".png"});
 await p.getByLabel("搜索英雄").fill("引力");assert.equal(await p.locator(".gallery-hero-card").count(),1);
 await p.locator(".gallery-hero-card").click();const d=p.locator("dialog[open]");await d.waitFor();
 await d.getByRole("button",{name:"移动",exact:true}).click();await d.getByLabel("动画朝向").selectOption("6");
 assert.equal(await d.locator("[data-sprite-pose]").getAttribute("data-sprite-pose"),"walk");assert.equal(await d.locator("[data-sprite-pose]").getAttribute("data-sprite-direction"),"6");
 await d.getByRole("button",{name:"阵亡",exact:true}).click();await p.waitForTimeout(450);assert.equal(await d.locator("[data-sprite-pose]").getAttribute("data-sprite-frame"),"14");
 await d.getByRole("button",{name:"技能",exact:true}).click();await d.getByRole("button",{name:/引斥球/}).click();assert.equal(await d.locator('[data-area="effect"]').count(),9);
 await d.getByLabel("技能轴向").selectOption("2");assert.equal(await d.locator('[data-area="effect"]').count(),9);
 await d.getByRole("button",{name:/空间崩塌/}).click();assert.equal(await d.locator('[data-area="effect"]').count(),19);
 await p.screenshot({path:"/tmp/hct331-skill-"+width+".png"});
 await d.getByRole("button",{name:"装备",exact:true}).click();assert.equal(await d.locator(".gallery-gear-grid>div").count(),6);
 await d.getByRole("button",{name:"科技树",exact:true}).click();await d.getByLabel("收藏馆模拟等级").selectOption("4");await d.getByRole("button",{name:"选择此路线"}).first().click();assert.equal(await d.locator(".branch-0 .tree-unlocked").count(),1);
 await d.getByRole("button",{name:"属性",exact:true}).click();assert.equal(await d.locator(".gallery-stat-grid>div").count(),9);
 await p.screenshot({path:"/tmp/hct331-detail-"+width+".png"});
 assert.equal(await d.evaluate(el=>el.scrollWidth>el.clientWidth),false);
 await p.keyboard.press("Escape");assert.equal(await p.locator("dialog[open]").count(),0);
 await p.getByLabel("搜索英雄").fill("");await p.locator(".gallery-hero-card").filter({hasText:"闻骨"}).click();await d.getByRole("button",{name:"骸骨狼伙伴"}).click();assert.ok(await d.locator("[data-sprite-pose] image").getAttribute("href").then(s=>s.endsWith("wolf.png")));
 await d.getByRole("button",{name:"下一位英雄"}).click();await d.getByRole("heading",{name:"听风",exact:true}).waitFor();
 await d.getByRole("button",{name:"关闭详情 ×"}).click();await p.getByRole("button",{name:"返回大厅"}).click();
 assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);await p.close();
 }
 console.log("PASS desktop/mobile: gallery search, directions, animations, 9/19 area, gear, tree, wolf, navigation");
}finally{await browser.close()}
