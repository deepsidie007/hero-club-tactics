import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
const world={id:"qa330",name:"双人战棋测试世界",club:"青锋俱乐部",slot:1,players:2,operating:500,draft:600};
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const p=await b.newPage({viewport}),errors=[],bad=[];let signed=false;p.on("pageerror",e=>errors.push(e.message));p.on("response",r=>{if(r.url().includes("/art/")&&r.status()>=400)bad.push(r.url())});
  await p.route("**/api/**",async route=>{let path=new URL(route.request().url()).pathname.slice(5),data,status=200;
    if(path==="me"){data=signed?{username:"manager"}:{error:"登录"};status=signed?200:401}
    else if(path==="auth/login"){signed=true;data={username:"manager"}}
    else if(path==="worlds")data=[world];
    else if(path.endsWith("/economy"))data={balance:50000,available:50000,frozen:0,draft:600,materials:{fragments:0,cores:0},period:1,stock:[],items:[],occupied:[],auctions:[],listings:[],ledger:[],clubs:[{id:"a",name:world.club}],club:"a"};
    else{status=404;data={error:"unmocked "+path}}
    await route.fulfill({status,contentType:"application/json",body:JSON.stringify(data)});
  });
  await p.goto("http://127.0.0.1:5176/");await p.getByRole("heading",{name:"俱乐部经理登录"}).waitFor();
  await p.waitForFunction(()=>document.querySelector(".club-hall-illustration img")?.naturalWidth===1536);assert.ok(await p.locator(".club-hall-illustration img").evaluate(i=>i.complete&&i.naturalWidth===1536));
  await p.screenshot({path:"/tmp/hct330-lobby-"+viewport.width+".png"});
  await p.getByLabel("账号").fill("manager");await p.getByLabel("密码").fill("disposable-test");await p.getByRole("button",{name:"登录",exact:true}).click();
  await p.locator(".club-world-card").waitFor();assert.equal(await p.locator(".club-world-card .club-crest").getAttribute("src"),"/art/v330/crest-a.png");assert.ok(await p.locator(".club-world-wallet").getByText("500 G").count());
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await p.screenshot({path:"/tmp/hct330-world-"+viewport.width+".png"});
  await p.getByRole("button",{name:"进入俱乐部 · 装备经营"}).click();await p.getByRole("heading",{name:"青锋俱乐部 · 装备管理"}).waitFor();
  await p.locator(".econ-card .equipment-icon346").first().waitFor();
  const shopArt=await p.locator(".econ-card [data-gear-art]").evaluateAll(nodes=>nodes.map(n=>n.dataset.gearArt));
  assert.equal(shopArt.length,16);await p.screenshot({path:"/tmp/hct346-shop-"+viewport.width+".png"});
  await p.getByRole("button",{name:"我的仓库 · 0"}).click();await p.getByText("尚无装备，到商店购买第一件装备。").waitFor();
  await p.getByRole("button",{name:"锻造工坊",exact:true}).click();await p.getByRole("heading",{name:"锻造装备"}).waitFor();
  const forgeArt=await p.locator(".econ-card [data-gear-art]").evaluateAll(nodes=>nodes.map(n=>n.dataset.gearArt));assert.equal(forgeArt.length,56);
  assert.equal(new Set([...shopArt,...forgeArt]).size,72);
  await p.getByLabel("搜索装备").fill("星砂瓶");await p.locator(".econ-card [data-gear-art='71']").waitFor();assert.equal(await p.locator(".econ-card [data-gear-art]").count(),1);await p.getByLabel("搜索装备").fill("");
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await p.screenshot({path:"/tmp/hct330-gear-"+viewport.width+".png"});
  await p.getByRole("button",{name:"返回世界"}).click();await p.locator(".club-world-card").waitFor();
  assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);await p.close();
 }
 console.log("Desktop/mobile lobby, login, world card, crest, equipment tabs, return, no horizontal overflow passed");
}finally{await b.close()}
