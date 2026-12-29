import test from "node:test";
import assert from "node:assert/strict";
import {newGearBattle,gearAct,controlStimulus,tenacityPercent,restoreEnergy,rescueBonus} from "../src/lab363/gear364.js";
import {fresh,play} from "../src/lab363/engine.js";
import {initialBuild} from "../src/recruitment.js";
test("ice slides in actual movement, costs only the voluntary step, and interrupts path",()=>{
 const a=newGearBattle("ice",false),b=gearAct(a,"move",62,[62]),u=b.units[2];
 assert.equal(u.pos,63);assert.equal(u.ap,a.units[2].ap-1);assert.equal(u.moves,a.units[2].moves-1);assert.equal(u.gearUsed.studySlides,1);assert.equal(a.units[2].pos,61);
});
test("snow boots consume only the first legal slide per round",()=>{
 let s=newGearBattle("ice",true);s=gearAct(s,"move",62,[62]);assert.equal(s.units[2].pos,62);assert.equal(s.units[2].gearUsed.studyIceRound,1);
 s=gearAct(s,"move",63,[63]);assert.equal(s.units[2].pos,64);assert.equal(s.units[2].gearUsed.studySlides,1);
 s=gearAct(s,"end");s=gearAct(s,"end");assert.equal(s.round,2);s=gearAct(s,"move",63,[63]);assert.equal(s.units[2].pos,63);assert.equal(s.units[2].gearUsed.studyIceRound,2);
});
test("occupied slide destination does not consume boot protection",()=>{
 const a=newGearBattle("ice",true);a.units[0].pos=63;const b=gearAct(a,"move",62,[62]);assert.equal(b.units[2].pos,62);assert.equal(b.units[2].gearUsed.studyIceRound,undefined);
});
test("tenacity uses equipped 0/10/20 percent, counts newest control only",()=>{
 for(const p of [0,10,20]){let a=newGearBattle("tenacity",p);assert.equal(tenacityPercent(a),p);a=controlStimulus(a,"root",2);assert.equal(a.units[2].root,2);assert.equal(a.units[2].gearUsed.studyTenacityCredit,p*2);const b=controlStimulus(a,"root",2);assert.deepEqual(a,b)}
});
test("actual root branch consumes tenacity credit, reference preserves root",()=>{
 for(const profile of ["reference","tenacityGear"] as const){
 const a=initialBuild(3),b=initialBuild(2);a.level=8;a.route=0;b.equipment={items:{头盔:{name:"坚毅面甲",level:0,unlocked:0},戒指:{name:"清心戒",level:0,unlocked:0}}};
 let s=fresh("duel",[{starters:[3],bench:[],builds:{3:a}},{starters:[2],bench:[],builds:{2:b}}],{mode:1,positions:[[63],[76]],labProfile:profile});if(s.order[0]!==3)s=play(s,2,"end",0);
 s.units[2].gearUsed.studyTenacityCredit=80;s=play(s,1,"branch8",76);assert.equal(s.units[2].root,profile==="reference"?1:0);assert.equal(s.units[2].gearUsed.studyTenacityBlocked,profile==="reference"?undefined:1);
 }
});
test("resource and rescue contracts are one-shot and reject irrelevant or full triggers",()=>{
 const a={amount:1,used:false};assert.deepEqual(restoreEnergy(a,true,"AP"),a);assert.deepEqual(restoreEnergy(a,false,"focus"),a);assert.deepEqual(restoreEnergy({amount:3,used:false},true,"focus"),{amount:3,used:false});const b=restoreEnergy(a,true,"focus");assert.deepEqual(b,{amount:2,used:true});assert.deepEqual(restoreEnergy(b,true,"focus"),b);
 const r={hp:20,used:false};assert.deepEqual(rescueBonus(r,false),r);assert.deepEqual(rescueBonus({hp:75,used:false},true),{hp:75,used:false});const x=rescueBonus(r,true);assert.deepEqual(x,{hp:27,used:true});assert.deepEqual(rescueBonus(x,true),x);assert.deepEqual(rescueBonus({hp:73,used:false},true),{hp:75,used:true});
});
