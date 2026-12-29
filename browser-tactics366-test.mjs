import assert from "node:assert/strict";
import {chromium} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import {emptyBook,editBook} from "./dist-server/tactics366.js";
import {initialSeason,applySeason,seasonView} from "./dist-server/season.js";
import {initialBuild,createRecruit,recruitPool} from "./dist-server/recruitment.js";
import {roster} from "./dist-server/hex.js";
import {randomUUID} from "node:crypto";
const browser=await chromium.launch({executablePath:process.env.HCT_CHROMIUM??"/usr/bin/chromium",args:["--no-sandbox","--disable-dev-shm-usage"],headless:true});
try{for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const context=await browser.newContext({viewport}),p=await context.newPage(),errors=[],requests=[];p.on("pageerror",e=>errors.push(e.message));p.on("dialog",d=>d.accept());
 const world={id:randomUUID(),name:"战术测试世界",club:"蓝方俱乐部",slot:1,players:2,operating:500,draft:600,formalEnabled:false};
 const clubs=[{id:randomUUID(),name:world.club,slot:1},{id:randomUUID(),name:"红方",slot:2}];
 let s=initialSeason();s.recruit=createRecruit(12,5,7,0,1);s.recruit.phase="management";s.recruit.signed=recruitPool(12).map((id,i)=>({id,owner:i<6?0:1,build:initialBuild(id),price:30,played:0,history:[]}));s.fixtures=[{id:1,format:3,extra:false}];
 for(const [side,b] of [[0,{action:"prepare"}],[0,{action:"ban",mapId:"river"}],[1,{action:"ban",mapId:"river"}]])s=applySeason(s,side,b,1,()=>0);
 const books={trial:emptyBook(),permanent:emptyBook()},own=()=>s.recruit.signed.filter(h=>h.owner===0).map(h=>({id:h.id,build:h.build}));
 await p.route("**/api/**",async route=>{const req=route.request(),path=new URL(req.url()).pathname,body=req.method()==="POST"?req.postDataJSON():null;requests.push([path,body]);let result,status=200;
 if(path==="/api/me")result={username:"fixture"};
 else if(path==="/api/worlds")result=[world];
 else if(path.endsWith("/tactics/trial")||path.endsWith("/tactics/permanent")){const mode=path.endsWith("trial")?"trial":"permanent";try{if(body)books[mode]=editBook(books[mode],body,own(),1,randomUUID);result={mode,...books[mode],owned:own()}}catch(e){status=422;result={error:e.message}}}
 else if(path.endsWith("/formal-season/recruit"))result={side:0,clubs,ready:[true,true],formalLocked:true,formal:true,managementOnly:true,bundleLocks:[],experienceEnabled:true,state:{...s.recruit,cash:500,pool:[],signed:s.recruit.signed.map(h=>h.owner===0?h:{...h,build:undefined,level:h.build.level})},locked:false};
 else if(path.endsWith("/economy"))result={items:[{id:randomUUID(),name:"精钢长剑",unlocked:0}]};
 else if(path.endsWith("/season")){if(body)s=applySeason(s,0,body,1,()=>0);result={...seasonView(s,0),clubs,formal:false}}
 else {status=404;result={error:"fixture not supported"}}
 await route.fulfill({status,contentType:"application/json",body:JSON.stringify(result)});
 });
 await p.goto("http://127.0.0.1:5196");await p.getByRole("button",{name:"赛事中心 · 12英雄测试"}).click();await p.getByRole("button",{name:"载入 / 编辑战术方案"}).click();await p.getByRole("heading",{name:"赛前战术配置"}).waitFor();
 for(const id of [0,1,2])await p.getByRole("button",{name:roster[id].name+" 首发",exact:true}).click();
 await p.getByRole("button",{name:roster[3].name+" 替补",exact:true}).click();await p.getByLabel("战术方案名称").fill("祭坛预设");await p.getByRole("button",{name:"保存方案",exact:true}).click();await p.getByText("战术方案已保存（未改变实际配装）").waitFor();assert.equal(books.trial.plans.length,1);
 await p.getByLabel("假设对手打法").selectOption("ranged");await p.getByText(/优先考虑有位移/).waitFor();
 await p.getByRole("button",{name:"载入本场阵容（当前配装）"}).click();await p.getByText(/首发 3\/3 · 替补 1\/2/).waitFor();assert.equal(requests.filter(x=>x[1]?.action==="lineup").length,0);
 await p.getByRole("button",{name:"载入 / 编辑战术方案"}).click();await p.getByRole("button",{name:/祭坛预设/}).first().click();await p.getByRole("button",{name:"载入本场阵容（当前配装）"}).click();await p.getByRole("button",{name:"锁定阵容",exact:true}).click();await p.getByRole("button",{name:"等待对方",exact:true}).waitFor();assert.equal(requests.filter(x=>x[1]?.action==="lineup").length,1);assert.equal(s.current.lineups[0].starters.length,3);
 // Re-entry preserves test plan; permanent mode must not expose it.
 await p.reload();await p.getByRole("button",{name:"永久英雄管理",exact:true}).click();await p.getByRole("button",{name:"战术配置",exact:true}).click();await p.getByRole("heading",{name:"赛前战术配置"}).waitFor();assert.equal(await p.getByText("祭坛预设",{exact:true}).count(),0);await p.getByRole("button",{name:"1V1",exact:true}).click();await p.getByRole("button",{name:roster[0].name+" 首发",exact:true}).click();await p.getByLabel("战术方案名称").fill("永久单挑");await p.getByRole("button",{name:"保存方案",exact:true}).click();await p.getByText("战术方案已保存（未改变实际配装）").waitFor();assert.equal(books.permanent.plans.length,1);
 await p.getByRole("button",{name:"查询仓库建议"}).click();await p.getByText(/精钢长剑 \+0/).waitFor();await p.getByRole("button",{name:"删除永久单挑",exact:true}).click();await p.getByText("已删除战术方案").waitFor();assert.equal(books.permanent.plans.length,0);assert.equal(books.trial.plans.length,1);assert.deepEqual(errors,[]);await context.close();console.log("PASS",viewport);
}}finally{await browser.close()}
