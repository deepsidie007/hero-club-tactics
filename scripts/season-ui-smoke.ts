import bundled from "@sparticuz/chromium";
import {chromium} from "/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import {initialSeason,applySeason,seasonView} from "../src/season.js";
import {createRecruit,recruitPool,initialBuild} from "../src/recruitment.js";
import {mapDef} from "../src/mapFeatures.js";
let state=initialSeason();state.recruit=createRecruit(12,5,7,0,0);state.recruit.signed=recruitPool(12).map((id,i)=>({id,owner:i<6?0:1,price:30,build:initialBuild(id),played:0,history:[]}));state.recruit.phase="management";
const rng=(n:number)=>n-1;
const clubs=[{id:"a",name:"蓝队",slot:1},{id:"b",name:"红队",slot:2}];
const browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args,headless:true});
try{
 const pages=await Promise.all([browser.newPage({viewport:{width:1440,height:900}}),browser.newPage({viewport:{width:1440,height:900}})]);
 const errors:string[]=[];
 for(const [i,p] of pages.entries()){
  const side=i as 0|1;p.on("pageerror",e=>errors.push(e.message));
  await p.route("**/api/**",async route=>{let result:any,status=200;const path=new URL(route.request().url()).pathname;const body=route.request().postDataJSON();
   try{if(path.endsWith("/me"))result={username:"manager"+i};else if(path.endsWith("/worlds"))result=[{id:"test",name:"测试世界",club:clubs[i].name,slot:i+1,players:2,operating:500,draft:600}];else if(path.endsWith("/season/battle")){if(body&&body.action!=="start")state=applySeason(state,side,{action:"battle",command:body.action,target:body.target??0,battleVersion:body.version},1000,rng);result=seasonView(state,side).current?.battle??null;}else if(path.endsWith("/season")){if(body)state=applySeason(state,side,body,1000,rng);result={...seasonView(state,side),clubs};}else throw Error(path);}
   catch(e){status=422;result={error:(e as Error).message};}
   await route.fulfill({status,contentType:"application/json",body:JSON.stringify(result)});
  });
  await p.goto("http://127.0.0.1:5176/");
  await p.getByRole("button",{name:"赛事中心 · 12英雄测试"}).click();
  await p.getByRole("button",{name:"确认开启赛季"}).click();
 }
 await pages[0].getByRole("button",{name:"进入赛前准备"}).click();
 for(const p of pages){await p.getByRole("button",{name:/试炼平原/}).click();}
 for(const p of pages){await p.getByRole("button",{name:"首发",exact:true}).first().click();await p.getByRole("button",{name:"锁定阵容"}).click();}
 for(const [i,p] of pages.entries()){
  await p.getByText("双方阵容公开 · 秘密部署").waitFor();
  const coord=mapDef(state.current!.mapId!).tiles.findIndex(t=>t.spawn===(i===0?"blue":"red"));
  await p.locator("select").first().selectOption(String(coord));await p.getByRole("button",{name:"确认部署"}).click();
 }
 for(const p of pages){await p.getByRole("button",{name:"进入全屏真人战场"}).click();await p.locator(".tactics-svg").waitFor();}
 if(errors.length)throw Error(errors.join(";"));
 console.log("Two mocked authenticated browser clients: open, ban, lineup, deployment, fullscreen duel UI passed");
}finally{await browser.close()}
