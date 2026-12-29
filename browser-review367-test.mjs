import assert from "node:assert/strict";
import {chromium} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import {fresh,play,view} from "./dist-server/hex.js";
import {finishedReport} from "./dist-server/matchStats.js";
import {initialSeason,seasonView} from "./dist-server/season.js";
import {mapDef} from "./dist-server/mapFeatures.js";
import {randomUUID} from "node:crypto";
const s=fresh("river",[{starters:[0,2,7],bench:[]},{starters:[3,5,6],bench:[]}],{mode:3});
s.units[0].pos=mapDef("river").tiles.findIndex(t=>t.zone);s.units[0].protection=false;s.order=[0];s.units[0].ap=5;s.score[0]=11;
const n=play(s,1,"end",0);
const state=initialSeason();state.number=2;state.fixtures=[{id:1,format:3,extra:false,result:1,score:[12,0],starters:[[0,2,7],[3,5,6]],participants:[[0,2,7],[3,5,6]],report:finishedReport(n)},{id:2,format:1,extra:false,result:2,score:[0,0],participants:[[0],[5]]}];
const world={id:randomUUID(),name:"复盘测试世界",club:"蓝方",slot:1,players:2,operating:500,draft:600,formalEnabled:false};
const clubs=[{id:randomUUID(),name:"蓝方",slot:1},{id:randomUUID(),name:"红方",slot:2}];
const browser=await chromium.launch({executablePath:process.env.HCT_CHROMIUM??"/usr/bin/chromium",args:["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"],headless:true});
try{for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const p=await browser.newPage({viewport}),errors=[],replays=[];p.on("pageerror",e=>errors.push(e.message));
 await p.route("**/api/**",async route=>{const url=new URL(route.request().url()),path=url.pathname;let data,status=200;
 if(path==="/api/me")data={username:"fixture"};
 else if(path==="/api/worlds")data=[world];
 else if(path.endsWith("/season"))data={...seasonView(state,0),clubs,formal:false};
 else if(path.endsWith("/season/replay")){replays.push(url.searchParams.get("revision"));data={revision:Number(url.searchParams.get("revision")),maxRevision:1,command:"end",battle:view(n,1)}}
 else{status=404;data={error:"fixture not supported"}}
 await route.fulfill({status,contentType:"application/json",body:JSON.stringify(data)});
 });
 await p.goto("http://127.0.0.1:5197");await p.getByRole("button",{name:"赛事中心 · 12英雄测试"}).click();
 await p.getByRole("button",{name:"对局复盘",exact:true}).click();await p.getByRole("heading",{name:"对局复盘与战术数据"}).waitFor();
 await p.getByLabel("赛制").selectOption("3");assert.equal(await p.getByRole("button",{name:"复盘",exact:true}).count(),1);
 await p.getByRole("button",{name:"复盘",exact:true}).click();await p.getByRole("heading",{name:"行动效率与技能使用"}).waitFor();
 await p.getByRole("button",{name:/第1轮 · 操作1/}).click();await p.getByRole("heading",{name:"第2季 · 第1场录像"}).waitFor();assert.deepEqual(replays,["1"]);
 await p.getByRole("button",{name:"返回赛事中心"}).click();await p.getByRole("heading",{name:"对局复盘与战术数据"}).waitFor();
 await p.getByLabel("赛制").selectOption("1");await p.getByRole("button",{name:"复盘",exact:true}).click();await p.getByText("该场比赛为旧版本，暂无完整统计。").waitFor();assert.deepEqual(errors,[]);
 await p.close();console.log("PASS",viewport);
}}finally{await browser.close()}
