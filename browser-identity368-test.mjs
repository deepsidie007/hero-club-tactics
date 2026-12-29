import assert from "node:assert/strict";
import {chromium} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import {defaultIdentity368,honorSummary,identityLook,editIdentity368} from "./dist-server/identity368.js";
import {initialSeason} from "./dist-server/season.js";
import {randomUUID} from "node:crypto";
const s=initialSeason();s.number=2;s.fixtures=[{id:1,format:3,extra:false,result:1,participants:[[0,2,7],[3,5,6]]}];s.archive=[{number:1,fixtures:s.fixtures,champion:1,points:[25,12],wins:[5,2],cash:[0,0],draft:[0,0],recruit:null}];
const history={trial:honorSummary(s,0),formal:null};
const browser=await chromium.launch({executablePath:process.env.HCT_CHROMIUM??"/tmp/chromium",args:["--no-sandbox","--disable-dev-shm-usage"],headless:true});
try{for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const p=await browser.newPage({viewport}),errors=[];p.on("pageerror",e=>errors.push(e.message));
 let state=defaultIdentity368(),name="旧俱乐部";const id=randomUUID();
 await p.route("**/api/**",async route=>{const req=route.request(),path=new URL(req.url()).pathname;let data,status=200;
  if(path==="/api/me")data={username:"fixture"};
  else if(path==="/api/worlds")data=[{id,name:"荣誉测试",club:name,slot:1,players:2,operating:500,draft:600,formalEnabled:false,identity:identityLook(state)}];
  else if(path.endsWith("/identity")){try{if(req.method()==="POST"){const next=editIdentity368(state,name,req.postDataJSON(),history);state=next.state;name=next.name;}data={slot:1,name,version:state.version,identity:identityLook(state),numbers:state.numbers,honors:history,formalEnabled:false,clubs:[{slot:1,name,identity:identityLook(state)},{slot:2,name:"对手",identity:{theme:"gold",emblem:"trophy"}}]};}catch(e){status=422;data={error:e.message}}}
  else {status=404;data={error:"fixture not supported"}}
  await route.fulfill({status,contentType:"application/json",body:JSON.stringify(data)});
 });
 await p.goto("http://127.0.0.1:5198");await p.getByRole("button",{name:"俱乐部荣誉殿堂"}).click();
 await p.getByLabel("俱乐部队名").fill("翡翠战团");await p.getByRole("button",{name:"主题 翡翠"}).click();await p.getByRole("button",{name:"队徽 利刃"}).click();await p.getByRole("button",{name:"保存俱乐部资料"}).click();await p.getByText("已保存",{exact:true}).waitFor();assert.equal(name,"翡翠战团");assert.deepEqual(identityLook(state),{theme:"jade",emblem:"weapon"});
 await p.getByRole("button",{name:"冠军陈列",exact:true}).click();await p.getByRole("heading",{name:"第 1 赛季"}).waitFor();assert.ok(await p.getByRole("button",{name:"正式赛季荣誉"}).isDisabled());
 await p.getByRole("button",{name:"英雄荣誉",exact:true}).click();await p.getByRole("button",{name:"纪念号码",exact:true}).first().click();await p.getByLabel("纪念号码",{exact:true}).fill("7");await p.getByRole("button",{name:"保存纪念号码"}).click();await p.getByText("已保存",{exact:true}).waitFor();assert.ok(Object.values(state.numbers.trial).includes(7));
 await p.getByRole("button",{name:"历史纪录榜",exact:true}).click();await p.getByRole("heading",{name:"俱乐部历史战绩"}).waitFor();
 await p.getByRole("button",{name:"返回",exact:true}).click();await p.getByRole("heading",{name:"翡翠战团",exact:true}).waitFor();assert.ok(await p.locator(".club-world-card .crest368").count());
 await p.reload();await p.getByRole("heading",{name:"翡翠战团",exact:true}).waitFor();await p.getByRole("button",{name:"俱乐部荣誉殿堂"}).click();await p.getByRole("button",{name:"英雄荣誉",exact:true}).click();await p.getByText("#7",{exact:true}).waitFor();await p.getByRole("button",{name:"纪念号码",exact:true}).first().click();await p.getByRole("button",{name:"移除纪念号码"}).click();await p.getByText("已保存",{exact:true}).waitFor();assert.equal(Object.keys(state.numbers.trial).length,0);
 assert.deepEqual(errors,[]);await p.close();console.log("PASS",viewport);
}}finally{await browser.close()}
