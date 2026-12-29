import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {fresh,play} from "../src/hex.js";
import {createLab,labAct,labView,availableActions,deterministic,type LabSession} from "../src/lab363/session.js";
const action=(s:LabSession,type:string,target=0)=>labAct(s,type,target);
test("generated candidate engine is pinned to current live engine and is isolated",()=>{
 const src=readFileSync("src/hex.ts","utf8"),sha=createHash("sha256").update(src).digest("hex");
 assert.ok(readFileSync("src/lab363/engine.ts","utf8").startsWith("// Generated from src/hex.ts SHA256 "+sha));
 assert.ok(!readFileSync("src/server.ts","utf8").includes("lab363"));
 const l=createLab("wind",false),b=structuredClone(l.battle);
 const {labProfile,...live}=b;
 const expected=deterministic((l.seed+Math.imul(1,2654435761))>>>0,()=>play(live,1,"attack",76));
 const actual=action(l,"attack",76).battle;
 const {labProfile:_,...result}=actual;assert.deepEqual(result,expected);
 assert.deepEqual(l.battle,b);
});
test("wind candidate: actual mark-shot damage improves and first retreat avoids opportunity",()=>{
 const run=(c:boolean)=>{let s=createLab("wind",c);s=action(s,"skill",76);const before=s.battle.units[0].hp;s=action(s,"attack",76);const damage=before-s.battle.units[0].hp;const hp=s.battle.units[2].hp;s=action(s,"move",62);return {damage,opLoss:hp-s.battle.units[2].hp,s}};
 const r=run(false),c=run(true);assert.ok(c.damage>r.damage);assert.ok(r.opLoss>0);assert.equal(c.opLoss,0);assert.equal(c.s.battle.units[2].gearUsed.studyRetreatRound,-1);
});
test("mechanic candidate: actual neighboring wall damage bonus, no wall means no bonus",()=>{
 const run=(c:boolean,wall:boolean)=>{let s=createLab("mechanic",c);if(wall)s=action(s,"skill",62);const old=s.battle.units[0].hp;s=action(s,"attack",76);return old-s.battle.units[0].hp};
 assert.equal(run(true,false),run(false,false));assert.ok(run(true,true)>run(false,true));
});
test("bone command: no command means no active attack next round, valid soul fire grants permission",()=>{
 function round2(candidate:boolean,command:boolean){let s=createLab("bone",candidate);assert.equal(labView(s).actor,8);const move=availableActions(s,75).find(a=>a.action==="move");assert.ok(move);s=labAct(s,"move",75,move.path);s=action(s,"end");while(s.battle.round===1){if(labView(s).actor===1&&command)s=action(s,"skill",76);s=action(s,"end");}assert.equal(s.battle.round,2);assert.equal(labView(s).actor,8);return s;}
 const blocked=round2(true,false),allowed=round2(true,true),reference=round2(false,false);
 assert.equal(blocked.battle.units[8].hit,true);assert.throws(()=>action(blocked,"attack",76));
 assert.equal(allowed.battle.units[8].hit,false);assert.equal(reference.battle.units[8].hit,false);
 assert.ok(action(allowed,"attack",76).battle.units[0].hp<allowed.battle.units[0].hp);
});
test("session reset, both maps, and all candidate opponents stay independent of live data",()=>{
 for(const scenario of ["bone","wind","mechanic"] as const)for(const candidate of [false,true])for(const map of ["duel","duelGrove"] as const)for(const opponent of [0,5,6,7,9,10,11]){
  const a=createLab(scenario,candidate,opponent,map),b=createLab(scenario,candidate,opponent,map);assert.deepEqual(a,b);const r=action(a,"end");assert.equal(r.battle.version,1);assert.equal(b.battle.version,0);assert.equal(a.battle.version,0);assert.equal(labView(r).side,r.battle.units[r.battle.order[0]].side);
 }
});
