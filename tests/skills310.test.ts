import test from "node:test";
import assert from "node:assert/strict";
import {fresh,play,view,unitStats,upgrade,ballCells} from "../src/hex.js";
import {defaultBuild,branchNodes,packTargets,activeBranch} from "../src/growth.js";
import {branchHint,moveHint} from "../src/battleMapMath.js";
import {absorb,ward,totalShield} from "../src/status310.js";
import {map} from "../src/catalog.js";
import {botStep} from "../src/solo.js";
const pos=(q:number,r:number)=>map.tiles.findIndex(t=>t.q===q&&t.r===r);
function level(id:number,route:0|1,lv=8){return {...defaultBuild(id===8?1:id),route,level:lv}}
function board(id:number,route:0|1,foe=id===5?0:5){
 const s=fresh("classic");for(const u of s.units){u.pos=-1;u.protection=false;}
 const a=s.units[id];a.pos=pos(0,0);a.side=1;a.ap=id===8?4:8;a.moves=unitStats(a).mov;a.build=level(id,route);a.hit=false;
 const t=s.units[foe];t.side=2;t.pos=pos(1,0);t.hp=unitStats(t).hp;s.order=[id,foe];return {s,a,t};
}
test("all 48 route nodes registered, destruction route enabled",()=>{
 assert.equal(Array.from({length:8},(_,i)=>branchNodes[i].length).reduce((a,b)=>a+b,0),48);
 assert.equal(activeBranch({id:3,build:level(3,1)},4)?.cd,3);
});
test("old save initializes without deleting HP and AP",()=>{
 const {s,a}=board(5,0);const old:any=JSON.parse(JSON.stringify(s));delete old.zones;delete old.units[5].wards;delete old.units[5].slows;delete old.units[5].bleed;
 const up=upgrade(old);assert.equal(up.units[5].hp,a.hp);assert.equal(up.units[5].ap,a.ap);assert.deepEqual(up.units[5].wards,[]);
});
test("iron talent adds attack; heavy strike spends four AP and attack quota",()=>{
 const {s,a,t}=board(0,1);assert.equal(unitStats(a).atk,10);const out=play(s,1,"branch8",t.pos);
 assert.equal(out.units[0].ap,4);assert.equal(out.units[0].hit,true);assert.equal(out.units[0].branchCd[8],2);
});
test("wolf regeneration skill acts on wolf only; lv6 removes DEF penalty",()=>{
 const {s,a}=board(8,1);a.hp=10;a.build=level(8,1,4);
 const out=play(s,1,"branch4",a.pos);assert.equal(out.units[8].hp,37);assert.equal(unitStats(out.units[8]).def,1);assert.equal(out.units[8].branchCd[4],5);
 a.build=level(8,1,6);const out2=play(s,1,"branch4",a.pos);assert.equal(unitStats(out2.units[8]).def,6);assert.equal(out2.units[8].branchCd[4],3);
});
test("bone guard creates independent 20% shields and no attack quota",()=>{
 const {s,a}=board(1,1);const w=s.units[8];w.pos=pos(-1,0);w.side=1;w.hp=55;
 const out=play(s,1,"branch8",a.pos);assert.equal(totalShield(out.units[1]),14);assert.equal(totalShield(out.units[8]),11);assert.equal(out.units[1].ap,5);assert.equal(out.units[1].hit,false);
 assert.throws(()=>play(s,1,"branch4",a.pos));
});
test("wind combo targets two visible enemies, spends only one quota and 4 AP",()=>{
 const {s,a,t}=board(2,1);const other=s.units[3];other.side=2;other.pos=pos(0,1);other.hp=80;
 const packed=packTargets(t.pos,other.pos);assert.ok(branchHint(view(s,1),packed,8));
 const out=play(s,1,"branch8",packed);assert.equal(out.units[2].ap,4);assert.equal(out.units[2].hit,true);assert.ok(out.units[t.id].hp<t.hp);assert.ok(out.units[3].hp<other.hp);
 assert.throws(()=>play(out,1,"attack",t.pos));
});
test("star control zone persists and disables movement via spatial lock",()=>{
 const {s,a,t}=board(3,0);const out=play(s,1,"branch6",a.pos);assert.equal(out.zones[0].kind,"gravity");assert.equal(out.units[3].hit,false);
 const locked=play(out,1,"branch8",t.pos);assert.equal(locked.units[t.id].root,1);assert.equal(locked.units[3].ap,1);const next=play(locked,1,"end",0);assert.equal(next.units[t.id].moves,unitStats(t).mov-2);
 assert.throws(()=>play(next,2,"move",pos(2,0)));assert.equal(moveHint(view(next,2),pos(2,0)),false);
});
test("rock quake and digging share AP but not attack quota",()=>{
 const {s,a,t}=board(4,1);a.build=level(4,1,6);
 const out=play(s,1,"branch4",a.pos);assert.equal(out.units[4].ap,5);assert.ok(out.units[t.id].hp<t.hp);assert.equal(out.units[t.id].slows[0].amount,1);
 const open=pos(-1,0);const dug=play(out,1,"skill",open);assert.equal(dug.units[4].ap,2);assert.equal(dug.holes.length,1);assert.throws(()=>play(dug,1,"attack",t.pos));
});
test("underground attack requires valid exit and target, consumes three AP once",()=>{
 const {s,a,t}=board(4,0);const exit=pos(0,0);a.pos=pos(-1,0);a.under=2;s.holes=[{pos:a.pos,hp:20,done:true}];
 // ally view of the enemy supplies visibility while underground
 const scout=s.units[2];scout.side=1;scout.pos=pos(0,1);scout.hp=75;
 assert.ok(branchHint(view(s,1),packTargets(exit,t.pos),4));const out=play(s,1,"branch4",packTargets(exit,t.pos));
 assert.equal(out.units[4].under,0);assert.equal(out.units[4].ap,5);assert.equal(out.units[4].pos,exit);assert.ok(out.units[t.id].hp<t.hp);
});
test("bleed ticks 3 before victim acts, does not stack",()=>{
 const {s,a,t}=board(5,0);const out=play(s,1,"branch4",t.pos);assert.equal(out.units[t.id].bleed,2);const hp=out.units[t.id].hp;
 const next=play(out,1,"end",0);assert.equal(next.units[t.id].bleed,1);assert.equal(next.units[t.id].hp,hp-3);
});
test("leaf healing scales with free MATK points and group heals, cleans slow",()=>{
 const {s,a}=board(6,0);a.build.points.matk=2;a.hp=40;const ally=s.units[2];ally.side=1;ally.pos=pos(-1,0);ally.hp=10;ally.slows=[{source:"cold",amount:2,turns:2}];
 const out=play(s,1,"branch8",a.pos);assert.equal(out.units[6].hp,54);assert.equal(out.units[2].hp,24);assert.deepEqual(out.units[2].slows,[]);assert.equal(out.units[6].hit,false);
});
test("leaf guard shield plus water shields absorb independently",()=>{
 const {s,a}=board(6,1);const out=play(s,1,"branch4",a.pos);const leaf=out.units[6];assert.equal(totalShield(leaf),9);ward(leaf,"water",13,1);assert.equal(totalShield(leaf),22);assert.equal(absorb(leaf,15),0);assert.equal(totalShield(leaf),7);assert.ok(leaf.wards.every(w=>w.source!=="water"));
});
test("tide root control does not spend attack, frost attack costs extra AP only if wrapped",()=>{
 const {s,a,t}=board(7,0);const out=play(s,1,"branch4",t.pos);assert.equal(out.units[7].hit,false);assert.equal(out.units[t.id].slows[0].amount,2);
 const blast=play(out,1,"branch8",t.pos);assert.equal(blast.units[7].ap,2);assert.equal(blast.units[t.id].extraMoveAP,2);assert.ok(blast.units[7].hit);
 const next=play(blast,1,"end",0);assert.equal(next.units[t.id].moves,unitStats(t).mov-2);
 const dest=pos(2,0);assert.ok(moveHint(view(next,2),dest));const moved=play(next,2,"move",dest);assert.equal(moved.units[t.id].extraMoveAP,0);assert.equal(moved.units[t.id].ap,unitStats(t).ap-map.tiles[dest].ap-2);
});
test("tide heal snapshot and second target scales with MATK",()=>{
 const {s,a}=board(7,1);a.hp=10;a.build.points.matk=2;const ally=s.units[2];ally.side=1;ally.pos=pos(-1,0);ally.hp=20;
 const out=play(s,1,"skill",ally.pos);assert.equal(out.units[2].hotAmount,6.6);assert.ok(Math.abs(out.units[7].hotAmount-3.96)<1e-9);
 const group=play(out,1,"branch8",a.pos);assert.equal(group.units[7].hp,27);assert.equal(totalShield(group.units[7]),8);
});
test("AI can choose expanded branches and stays within AP",()=>{
 const {s,a,t}=board(5,0);let out=botStep(s);assert.ok(out.version>s.version);assert.ok(out.units[5].ap<=8);if(out.units[t.id].hp===t.hp){assert.ok(out.units[5].rage);out=botStep(out);}assert.ok(out.units[t.id].hp<t.hp);assert.ok(out.units[5].ap<=8);
});
test("lv8 AI practice stress test: 4 maps, branch operations and end turn never exceed AP or HP",()=>{
 for(const mapId of ["river","frontier","ruins","grove"] as const){
  const a=[0,2,4,7,9],b=[1,3,5,6,11],builds=(ids:number[],route:0|1)=>Object.fromEntries(ids.filter(i=>i<8).map(i=>[i,level(i,route)]));
  const s0=fresh(mapId as any,[{starters:a.slice(0,3),bench:a.slice(3),builds:builds(a,1)},{starters:b.slice(0,3),bench:b.slice(3),builds:builds(b,0)}]);let s=s0;
  for(let i=0;i<200&&!s.winner;i++){
   const out=botStep(s);assert.ok(out.version>s.version);for(const u of out.units){assert.ok(u.ap>=0&&u.ap<=unitStats(u).ap);assert.ok(u.hp>=0&&u.hp<=unitStats(u).hp);}s=out;
  }
 }
});
test("three user-selected rhombus axes each give exactly 9 distinct cells",()=>{
 const k=pos(0,0),sets=[0,1,2].map(a=>ballCells("classic",k,a));for(const v of sets)assert.equal(new Set(v).size,9);
 assert.notDeepEqual(sets[0],sets[1]);assert.notDeepEqual(sets[1],sets[2]);assert.notDeepEqual(sets[0],sets[2]);
});
test("ball spends attack on cast, explodes on next star turn, shared CD and friendly fire",()=>{
 const {s,a,t}=board(3,1);const ally=s.units[2];ally.side=1;ally.pos=pos(0,1);ally.hp=75;s.order=[3,5];
 const k=packTargets(a.pos,1);assert.ok(branchHint(view(s,1),k,4));const out=play(s,1,"branch4",k);assert.equal(out.units[3].ap,5);assert.ok(out.units[3].hit);assert.equal(out.units[3].branchCd[4],3);assert.equal(out.units[3].branchCd[8],3);assert.equal(out.zones[0].cells?.length,9);
 assert.throws(()=>play(out,1,"branch8",a.pos));assert.equal(out.units[5].hp,t.hp);
 // Set next actor directly via a valid end action (new turn starts with delayed explosion).
 out.order=[5,3];out.units[5].ap=8;const blast=play(out,2,"end",0);
 assert.equal(blast.zones.length,0);assert.equal(blast.units[3].ap,8);assert.equal(blast.units[3].hit,false);assert.ok(blast.units[5].hp<t.hp);assert.ok(blast.units[2].hp<ally.hp);
 const positions=blast.units.filter(x=>x.hp>0&&x.pos>=0&&!x.under).map(x=>x.pos);assert.equal(positions.length,new Set(positions).size);
});
test("collapse covers 19 cells, shares cooldown and is removed when star dies",()=>{
 const {s,a,t}=board(3,1);const out=play(s,1,"branch8",a.pos);assert.equal(out.zones[0].cells?.length,19);assert.equal(out.units[3].branchCd[4],4);
 out.units[3].hp=1;out.units[5].ap=8;out.order=[5,3];const dead=play(out,2,"attack",a.pos);assert.equal(dead.units[3].hp,0);assert.equal(dead.zones.length,0);
});
