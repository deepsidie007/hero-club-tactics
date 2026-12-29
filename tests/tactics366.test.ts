import test from "node:test";
import assert from "node:assert/strict";
import {emptyBook,editBook,inspectPlan,selectionIssues,analyzeTactics,gearConflicts,suggestWarehouse,threatAdvice,type TacticalHero} from "../src/tactics366.js";
import {initialBuild,createRecruit,recruitPool} from "../src/recruitment.js";
import {initialSeason,applySeason,seasonView} from "../src/season.js";
import {unitStats} from "../src/hex.js";
import {tacticsApi366} from "../src/tacticsApi366.js";
const uid=(i:number)=>"00000000-0000-4000-8000-"+String(i).padStart(12,"0");
const mine:TacticalHero[]=recruitPool(12).slice(0,6).map(id=>({id,build:initialBuild(id)}));
const save=(version=0,format=3,starters=[0,1,2],bench=[3,4],name="试验方案")=>({action:"save",version,name,format,starters,bench});
test("server snapshot is authoritative; supports all formats, edit/copy/delete and immutable source",()=>{
 const b=emptyBook();const a=editBook(b,save(),mine,1,()=>uid(1));assert.equal(a.version,1);assert.deepEqual(b,emptyBook());assert.equal(a.plans[0].snapshot.length,5);
 const d=editBook(a,{...save(1,3,[0,2,3],[1],"调整"),id:uid(1)},mine,2,()=>uid(9));assert.equal(d.plans[0].id,uid(1));assert.equal(d.plans[0].createdAt,1);
 const e=editBook(d,save(2,1,[0],[],"单挑"),mine,3,()=>uid(2));const f=editBook(e,save(3,5,[0,1,2,3,4],[5],"团战"),mine,4,()=>uid(3));assert.equal(f.plans.length,3);
 assert.equal(editBook(f,{action:"delete",version:4,id:uid(2)},mine,5,()=>uid(4)).plans.length,2);
});
test("rejects stale, invalid, duplicate, foreign, wrong-format and forged equipment",()=>{
 const b=emptyBook();for(const p of [save(1),save(0,1,[0],[1]),save(0,3,[0,0,2]),save(0,3,[0,1,7]),save(0,3,[0,1,8]),save(0,3,[0,1,2],[0]),{...save(),snapshot:[]},{...save(),builds:{}},save(0,3,[0,1,2],[],"   ")])assert.throws(()=>editBook(b,p,mine,1,()=>uid(1)));
 const b1=editBook(b,save(),mine,1,()=>uid(1));assert.throws(()=>editBook(b1,save(1),mine,1,()=>uid(2)));assert.throws(()=>editBook(b1,{action:"delete",version:1,id:uid(9)},mine,1,()=>uid(2)));
});
test("snapshot detects changed growth or gear and transferred hero without auto repair",()=>{
 const p=editBook(emptyBook(),save(),mine,1,()=>uid(1)).plans[0];const fresh=structuredClone(mine);fresh[0].build.level=2;fresh[1].build.equipment={items:{武器:{name:"秘法权杖",level:0,unlocked:0}}};assert.deepEqual(inspectPlan(p,fresh).changed,[0,1]);assert.equal(inspectPlan(p,fresh.filter(h=>h.id!==2)).issues.length,1);
 assert.equal(p.snapshot[0].level,1);assert.deepEqual(p.snapshot[1].gear,{});
});
test("stats are canonical, reserve and companion not counted; duplicate gear and counter advice visible",()=>{
 const own=structuredClone(mine);for(const i of [0,1])own[i].build.equipment={items:{武器:{name:"铁锋",level:0,unlocked:0}}};const d={format:3 as const,starters:[0,1,2],bench:[3,4]},a=analyzeTactics(d,own);
 assert.equal(a.total.hp,own.slice(0,3).reduce((n,h)=>n+unitStats(h).hp,0));assert.equal(a.total.ap,own.slice(0,3).reduce((n,h)=>n+unitStats(h).ap,0));assert.deepEqual(gearConflicts(d,own),[{name:"铁锋",heroes:[0,1]}]);assert.ok(threatAdvice("ranged",d,own).available.includes(4));assert.ok(threatAdvice("ranged",d,own).inLine.includes(2));assert.ok(!selectionIssues(d,own).length);
});
test("warehouse only actual unbound eligible slot, no listings or locks, no source mutation",()=>{
 const h=mine[0],items=[{id:uid(1),name:"精钢长剑",unlocked:0},{id:uid(2),name:"断锋",unlocked:0,listing:"listing"},{id:uid(3),name:"铁锋",unlocked:0,equipped_hero:2},{id:uid(4),name:"破甲战斧",unlocked:0,deal_locked:true}];const x=suggestWarehouse(h,items);assert.deepEqual(x.map(i=>i.name),["精钢长剑"]);assert.equal(x[0].main,1);assert.equal(h.build.equipment,undefined);
});
test("loading plan never submits or leaks lineup; official season still snapshots real build",()=>{
 let s=initialSeason();s.recruit=createRecruit(12,5,7,0,1);s.recruit.phase="management";s.recruit.signed=recruitPool(12).map((id,i)=>({id,owner:i<6?0:1,build:initialBuild(id),price:30,played:0,history:[]}));s.fixtures=[{id:1,format:3,extra:false}];const a=(side:0|1,b:any)=>s=applySeason(s,side,b,1,()=>0);
 a(0,{action:"prepare"});a(0,{action:"ban",mapId:"river"});a(1,{action:"ban",mapId:"river"});const p=editBook(emptyBook(),save(),mine,1,()=>uid(1)).plans[0];assert.equal(seasonView(s,1).current?.revealed,null);a(0,{action:"lineup",starters:p.starters,bench:p.bench,builds:{0:{level:8}}});assert.equal(s.current?.lineups[0]?.builds?.[0].level,1);assert.equal(seasonView(s,1).current?.revealed,null);
});
test("API scopes private books by authenticated club and mode, rejects outsider, only writes plan table",async()=>{
 const books=new Map<string,any>(),writes:string[]=[];const world=uid(90),ids=[uid(91),uid(92)];const s=initialSeason();s.recruit=createRecruit(12,5,7,0,1);s.recruit.signed=recruitPool(12).map((id,i)=>({id,owner:i<6?0:1,build:initialBuild(id),price:30,played:0,history:[]}));
 const db={connect:async()=>({release(){},query:async(sql:string,args:any[]=[])=>{if(sql.startsWith("SELECT id FROM worlds"))return {rows:args[0]===world?[{id:world}]:[]};if(sql.startsWith("SELECT id,slot FROM clubs")){const i=ids.indexOf(args[1]);return {rows:i>=0?[{id:ids[i],slot:i+1}]:[]}}if(sql.includes("SELECT state FROM formal_seasons")||sql.includes("SELECT state FROM season_trials"))return {rows:[{state:s}]};if(sql.startsWith("SELECT state FROM club_tactics"))return {rows:books.has(args.join("/"))?[{state:books.get(args.join("/"))}]:[]};if(sql.startsWith("INSERT INTO club_tactics")){writes.push(sql);books.set(args.slice(0,2).join("/"),JSON.parse(args[2]));return {rows:[]}}assert.ok(["BEGIN","BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY","COMMIT","ROLLBACK"].includes(sql),sql);return {rows:[]}}})};
 const invoke=async(mode:"trial"|"permanent",id:string,body?:object)=>{let status=200,result:any;const r={status(n:number){status=n;return this},json(x:any){result=x;return this}};await tacticsApi366(db as any,async()=>({id}),mode)({params:{id:world},method:body?"POST":"GET",body} as any,r as any);return {status,result}};
 const a=await invoke("trial",ids[0],save());assert.equal(a.status,200);assert.equal(a.result.plans.length,1);assert.equal((await invoke("trial",ids[1])).result.plans.length,0);assert.equal((await invoke("permanent",ids[0])).result.plans.length,0);assert.equal((await invoke("trial",uid(93))).status,404);assert.equal((await invoke("trial",ids[1],save())).status,422);assert.equal(writes.length,1);assert.ok((await invoke("trial",ids[1])).result.owned.every((h:any)=>h.id>=6));
});
