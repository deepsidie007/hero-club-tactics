import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const p=await b.newPage({viewport}),errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto("http://127.0.0.1:5176/");
  await p.getByRole("button",{name:"查看英雄科技树 →"}).click();
  assert.equal(await p.locator(".tree-catalog-layout nav button").count(),12);
  await p.locator(".tree-catalog-layout nav button").filter({hasText:"听风"}).click();
  await p.getByLabel("模拟等级").selectOption("4");
  await p.getByRole("button",{name:"选择此路线"}).nth(1).click();
  assert.equal(await p.locator(".branch-1 .tree-unlocked").count(),1);
  await p.getByRole("button",{name:/疾风步/}).click();
  assert.equal(await p.locator(".tree-detail").getByText("本回合移动力+2",{exact:true}).count(),1);
  await p.getByRole("button",{name:"展开6/8级"}).click();
  assert.equal(await p.locator(".tree-branch .tree-node").count(),6);
  await p.getByLabel("模拟等级").selectOption("8");
  assert.equal(await p.locator(".branch-1 .tree-unlocked").count(),3);
  await p.getByLabel("模拟等级").selectOption("1");
  assert.equal(await p.locator(".tree-branch .tree-locked").count(),6);
  await p.getByRole("button",{name:"返回大厅"}).click();
  assert.equal(errors.length,0,errors.join(";"));
  await p.close();
 }
 console.log("Desktop/mobile catalog, route, level and details passed");
}finally{await b.close()}
