import assert from "node:assert/strict";
import chromium from "@sparticuz/chromium";
import {chromium as playwright} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
const b=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try{
 for(const viewport of [{width:1920,height:1080},{width:1366,height:768},{width:390,height:844},{width:360,height:640}]){
  const p=await b.newPage({viewport}),errors=[],writes=[];let signed=false;
  let worlds=Array.from({length:14},(_,i)=>({id:"w"+i,name:"世界 "+i,club:"青锋俱乐部 "+i,players:i%2?1:2,slot:1,operating:500+i,draft:600}));
  p.on("pageerror",e=>errors.push(e.message));
  await p.route("**/api/**",async r=>{let path=new URL(r.request().url()).pathname.slice(5),data,status=200;
   if(path==="me"){data=signed?{username:"manager"}:{error:"登录"};status=signed?200:401}
   else if(path==="auth/login"){signed=true;data={username:"manager"}}
   else if(path==="worlds"&&r.request().method()==="GET")data=worlds;
   else if(path==="worlds"||path==="worlds/join"){let req=r.request().postDataJSON();writes.push(path);let id=path==="worlds"?"new":"joined";worlds.push({id,name:req.name||"好友世界",club:req.club,players:path==="worlds"?1:2,slot:1,operating:500,draft:600});data={id,invite:"321012345678901234567890"}}
   else data={};
   await r.fulfill({status,contentType:"application/json",body:JSON.stringify(data)});
  });
  await p.goto("http://127.0.0.1:5176/");await p.getByRole("heading",{name:"俱乐部经理登录"}).waitFor();
  const check=async(label)=>{const m=await p.evaluate(()=>{const d=document.documentElement,card=document.querySelector(".lobby-world-detail336"),dock=document.querySelector(".lobby-dock336");return {w:d.scrollWidth,h:d.scrollHeight,vw:innerWidth,vh:innerHeight,dock:dock.getBoundingClientRect().bottom,card:card?{client:card.clientHeight,scroll:card.scrollHeight}:null}});assert.ok(m.w<=m.vw+1&&m.h<=m.vh+1&&m.dock<=m.vh+1,JSON.stringify(m));console.log(viewport.width,viewport.height,label,m);return m};
  await check("login");
  await p.getByLabel("账号").fill("manager");await p.getByLabel("密码").fill("disposable-test");await p.getByRole("button",{name:"登录",exact:true}).click();
  await p.getByLabel("选择世界").waitFor();assert.equal(await p.locator(".club-world-card").count(),1);
  const metrics=await check("world");assert.ok(metrics.card.scroll<=metrics.card.client+1,JSON.stringify(metrics));
  await p.screenshot({path:"/tmp/hct336-"+viewport.width+".png"});
  await p.getByLabel("选择世界").selectOption("w13");await p.getByRole("heading",{name:"青锋俱乐部 13"}).waitFor();assert.ok(await p.getByText("513 G").isVisible());
  await p.getByRole("button",{name:"＋ 创建世界"}).click();let dialog=p.getByRole("dialog");
  await dialog.getByLabel("世界名称").fill("新世界");await dialog.getByLabel("俱乐部名称").fill("白河");await dialog.getByRole("button",{name:"创建独立世界"}).click();
  await dialog.getByText("世界已创建！", {exact:false}).waitFor();assert.equal(await dialog.getByLabel("邀请码").inputValue(),"321012345678901234567890");await dialog.getByRole("button",{name:"完成"}).click();assert.equal(await p.getByLabel("选择世界").inputValue(),"new");
  await p.getByRole("button",{name:"加入好友世界"}).click();dialog=p.getByRole("dialog");await dialog.getByLabel("邀请码").fill("321012345678901234567890");await dialog.getByLabel("俱乐部名称").fill("新月");await dialog.getByRole("button",{name:"加入世界"}).click();await dialog.waitFor({state:"hidden"});assert.equal(await p.getByLabel("选择世界").inputValue(),"joined");
  await p.getByRole("button",{name:"战术图鉴",exact:true}).click();await p.getByRole("dialog").locator("details[open]").waitFor();await p.keyboard.press("Escape");await p.getByRole("dialog").waitFor({state:"hidden"});await check("returned");
  assert.deepEqual(writes,["worlds","worlds/join"]);assert.deepEqual(errors,[]);await p.close();
 }
 console.log("PASS viewport lobby, switch 14 worlds, create and invite, join, book, modal Escape");
}finally{await b.close()}
