import {auditedSource367} from "./helpers/auditedSource367.js";
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {pendingEffects} from "../src/equipment.js";
import {iceSlide,energyRestore,rescueBonus,tenacityCredit} from "../scripts/mechanism362-gear.mjs";
const d=JSON.parse(readFileSync("public/mechanism362.json","utf8"));
test("362 mechanism study is complete, paired and current rules are unchanged",()=>{
 assert.equal(d.version,"3.0.62");assert.equal(d.games,604);assert.equal(d.settled+d.unfinished,604);assert.equal(d.liveRulesChanged,false);assert.equal(d.formalEnabled,false);
 assert.equal(d.phases.length,16);assert.equal(d.phases.reduce((n:number,s:any)=>n+s.games,0),604);
 for(const [n,h] of Object.entries(d.sources))assert.equal(createHash("sha256").update(auditedSource367(n)).digest("hex"),h,n);
 assert.equal(d.duels.length,11);for(const r of d.duels){assert.equal(r.games,44);assert.equal(r.wins+r.losses+r.unfinished,44);assert.deepEqual(r.levels.map((l:any)=>l.games),[22,22]);assert.equal(r.levels.reduce((n:number,l:any)=>n+l.wins,0),r.wins);}
 assert.equal(d.team.length,10);for(const r of d.team){assert.equal(r.games,12);assert.equal(r.heroes.length,3);assert.ok(r.benchAppearances>0);for(const h of r.heroes)assert.equal(h.games,h.wins+h.losses+h.unfinished);}
 assert.deepEqual(d.gear.map((g:any)=>g.effect),pendingEffects);
 assert.deepEqual(d.duels.map((r:any)=>r.wins),[41,37,37,39,41,34,6,7,10,6,11]);
});
test("ice prototype consumes boots only on otherwise valid voluntary slide and resets by round",()=>{
 const base={enteredIce:true,legalNext:true,voluntary:true,hasBoot:true,usedRound:0,round:1};
 assert.deepEqual(iceSlide({...base,legalNext:false}),{slide:false,usedRound:0});
 assert.deepEqual(iceSlide({...base,voluntary:false}),{slide:false,usedRound:0});
 assert.deepEqual(iceSlide(base),{slide:false,usedRound:1});
 assert.deepEqual(iceSlide({...base,usedRound:1}),{slide:true,usedRound:1});
 assert.deepEqual(iceSlide({...base,usedRound:1,round:2}),{slide:false,usedRound:2});
});
test("energy prototype never restores AP or full/ineligible resource and triggers once",()=>{
 const base={eligible:true,resource:"candidateResource",amount:1,max:3,used:false};
 for(const resource of ["AP","ap","",null])assert.deepEqual(energyRestore({...base,resource}),{amount:1,used:false});
 assert.deepEqual(energyRestore({...base,eligible:false}),{amount:1,used:false});assert.deepEqual(energyRestore({...base,amount:3}),{amount:3,used:false});
 assert.deepEqual(energyRestore(base),{amount:2,used:true});assert.deepEqual(energyRestore({...base,amount:2,used:true}),{amount:2,used:true});
});
test("rescue prototype applies only on actual successful rescue and cannot exceed max HP",()=>{
 const base={successful:true,maxHP:75,hp:20,used:false};
 assert.deepEqual(rescueBonus({...base,successful:false}),{hp:20,used:false});
 assert.deepEqual(rescueBonus(base),{hp:27,used:true});assert.deepEqual(rescueBonus({...base,hp:72}),{hp:75,used:true});
 assert.deepEqual(rescueBonus({...base,used:true}),{hp:20,used:true});
});
test("tenacity prototype deterministically accumulates eligible control duration and preserves remainder",()=>{
 assert.deepEqual(tenacityCredit({duration:2,percent:10,credit:0,eligible:true}),{duration:2,credit:20});
 assert.deepEqual(tenacityCredit({duration:2,percent:10,credit:90,eligible:true}),{duration:1,credit:10});
 assert.deepEqual(tenacityCredit({duration:1,percent:20,credit:80,eligible:true}),{duration:0,credit:0});
 assert.deepEqual(tenacityCredit({duration:2,percent:20,credit:80,eligible:false}),{duration:2,credit:80});
});
