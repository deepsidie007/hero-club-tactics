import test from "node:test";
import assert from "node:assert/strict";
import {defaultBuild,validBuild,growthCosts,spent,activeBranch} from "../src/growth.js";
import {fresh,unitStats,play,view,upgrade} from "../src/hex.js";
import {createDraft,lockDraft,draftView,savedBuilds,validLineup} from "../src/draft.js";
import {map} from "../src/catalog.js";
import {branchHint} from "../src/battleMapMath.js";
const pos=(q:number,r:number)=>map.tiles.findIndex(t=>t.q===q&&t.r===r);
const build=(id:number,level:number,route:0|1|null)=>({...defaultBuild(id),level,route});
function board(id:number,level:number,route:0|1|null){
 const s=fresh();for(const u of s.units)u.pos=-1;
 const a=s.units[id];a.pos=pos(0,0);a.ap=8;a.protection=false;a.build=build(id,level,route);a.moves=4;
 const target=s.units[id===5?0:5];target.pos=pos(1,0);target.protection=false;s.order=[id,target.id];return {s,a,target};
}
test("confirmed gold curve, caps, no illegal allocations or third route",()=>{
 assert.deepEqual(growthCosts,[0,30,70,120,185,265,365,500]);
 const b=build(0,8,0);b.points.hp=6;b.points.def=1;assert.ok(validBuild(0,b));assert.equal(spent(b),7);
 assert.equal(unitStats({id:0,build:b}).hp,105);assert.equal(unitStats({id:0,build:b}).def,13);
 b.points.def=2;assert.ok(!validBuild(0,b));b.points.def=0;b.points.hp=7;assert.ok(!validBuild(0,b));
 assert.ok(!validBuild(0,build(0,3,1)));assert.ok(!validBuild(0,build(0,9,1)));
 assert.ok(validBuild(9,defaultBuild(9)));assert.ok(!validBuild(8,defaultBuild(8)));
});
test("wolf and owner share one point budget, independent caps",()=>{
 const b=build(1,8,0);b.points.hp=4;b.wolf!.atk=3;assert.ok(validBuild(1,b));
 assert.equal(unitStats({id:8,build:b}).atk,unitStats({id:8}).atk+3);
 b.wolf!.atk=4;assert.ok(!validBuild(1,b));b.wolf!.atk=0;b.points.atk=1;assert.ok(!validBuild(1,b));
});
test("server verifies private lineup builds and persists after lock and next draft",()=>{
 const a=build(0,8,0);a.points.hp=6;
 const d=lockDraft(createDraft(),1,{starters:[0,2,4],bench:[7,9],builds:{0:a}});
 assert.ok("phase" in d);if(!("phase" in d))throw Error();
 assert.equal(draftView(d,2).lineup,null);assert.equal(draftView(d,2).savedBuilds[0],undefined);
 assert.ok(!validLineup(1,{starters:[0,2,4],bench:[7,9],builds:{1:build(1,8,0)}}));
 const result=lockDraft(d,2,{starters:[1,3,5],bench:[6,11]});
 if("phase" in result)throw Error();
 assert.equal(result.units[0].hp,105);assert.equal(savedBuilds(result)?.[0][0].level,8);
 const next=createDraft("classic",result.version+1,savedBuilds(result));assert.equal(draftView(next,1).savedBuilds[0].level,8);
});
test("old battle migration retains HP and legacy core skill level",()=>{
 const {s,a}=board(2,2,null);delete (a as any).build;delete (a as any).branchCd;a.hp=29;
 const upgraded=upgrade(JSON.parse(JSON.stringify(s)));assert.equal(upgraded.units[2].hp,29);assert.equal(upgraded.units[2].build.level,2);
});
test("Lv1 cannot use core or branches, and other routes cannot be cast",()=>{
 const {s,a,target}=board(2,1,null);assert.throws(()=>play(s,1,"skill",target.pos));
 assert.throws(()=>play(s,1,"branch4",a.pos));a.build=build(2,4,0);assert.equal(activeBranch(a,4)?.name,"蓄力射击");assert.throws(()=>play(s,1,"branch4",a.pos));
});
test("wind step independent cooldown, costs 2 AP and keeps the attack quota",()=>{
 const {s,a}=board(2,4,1);a.cd=3;assert.ok(branchHint(view(s,1),a.pos,4));
 const t=play(s,1,"branch4",a.pos);assert.equal(t.units[2].ap,6);assert.equal(t.units[2].moves,6);assert.equal(t.units[2].cd,3);assert.equal(t.units[2].branchCd[4],3);assert.equal(t.units[2].hit,false);
 assert.throws(()=>play(t,1,"branch4",a.pos));
});
test("charged shot consumes attack quota and requires no movement",()=>{
 const {s,a,target}=board(2,6,0);a.moved=true;assert.throws(()=>play(s,1,"branch4",target.pos));a.moved=false;
 const t=play(s,1,"branch4",target.pos);assert.equal(t.units[2].hit,true);assert.equal(t.units[2].ap,5);assert.equal(t.units[5].weak,2);assert.throws(()=>play(t,1,"attack",target.pos));
});
test("iron route changes cooldown and applies confirmed taunt statuses",()=>{
 const {s,target}=board(0,8,0);const t=play(s,1,"skill",1<<target.id);
 assert.equal(t.units[0].cd,2);assert.ok(t.units[5].tauntWeak);assert.ok(t.units[5].tauntVulnerable);
});
test("blood regeneration heals exactly 20% max HP and spends 2 AP",()=>{
 const {s,a}=board(5,4,1);a.hp=10;a.ap=unitStats(a).ap;const t=play(s,2,"branch4",a.pos);assert.equal(t.units[5].hp,10+Math.floor(unitStats(a).hp*.2));assert.equal(t.units[5].ap,unitStats(a).ap-2);
});
test("sacrifice costs current HP and creates shield without spending attack quota",()=>{
 const {s,a}=board(5,8,1);a.hp=40;
 const t=play(s,2,"branch8",a.pos);assert.equal(t.units[5].hp,32);assert.equal(t.units[5].shield,Math.floor(unitStats(a).hp*.2));assert.equal(t.units[5].ap,5);assert.equal(t.units[5].hit,false);
});
test("blood finisher returns AP only for direct lethal hero strike",()=>{
 const {s,a,target}=board(5,8,0);target.hp=1;a.ap=unitStats(a).ap;
 const t=play(s,2,"branch8",target.pos);assert.equal(t.units[5].ap,unitStats(a).ap-4+2);assert.equal(t.units[5].hit,true);assert.equal(t.units[0].hp,0);
});
