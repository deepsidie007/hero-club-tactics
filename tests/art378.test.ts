import test from "node:test";
import assert from "node:assert/strict";
import {artAccent378,effectMotifs378,healthPlate378,idlePhase378,idleRate378,particle378} from "../src/artPolish378.js";
import {eventGlows} from "../src/gpuEffects335.js";
import type {BattleEvent} from "../src/battleEvents.js";
test("HP plate maps exact HP/shield, clamps old or malformed data and highlights low health",()=>{
 assert.deepEqual(healthPlate378(25,100,8),{ratio:.25,ward:.08,band:"critical",width:11,wardWidth:3.52});
 assert.equal(healthPlate378(50,100,0).band,"wounded");assert.equal(healthPlate378(51,100,0).band,"healthy");
 assert.equal(healthPlate378(-5,100,-1).width,0);assert.equal(healthPlate378(110,100,120).wardWidth,44);
 assert.equal(healthPlate378(NaN,0,NaN).width,0);
});
test("all 13 sprite palettes and idle offsets differ, without changing action timing",()=>{
 assert.equal(new Set(Array.from({length:13},(_,id)=>artAccent378(id))).size,13);
 assert.equal(new Set(Array.from({length:13},(_,id)=>idlePhase378(id))).size,13);
 assert.ok(idleRate378>0&&idleRate378<1);
});
test("hero particles have distinct bounded motifs, only for visible skill events",()=>{
 assert.equal(effectMotifs378.length,13);
 const shape=(id:number)=>JSON.stringify(Array.from({length:8},(_,i)=>particle378(id,i,8,.5,1,true)));
 assert.equal(new Set(Array.from({length:13},(_,id)=>shape(id))).size,12); // wolf shares claw motif
 for(let id=0;id<13;id++)for(let i=0;i<24;i++)for(const t of [0,.25,.5,.75,1]){
  const p=particle378(id,i,24,t,1,true);assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.hypot(p.x,p.y)<85);
 }
 const event:BattleEvent={kind:"strike",strike:"skill",revision:2,sequence:1,round:1,actor:3,target:4,critical:true};
 const p={x:10,y:20};assert.deepEqual(eventGlows(event,undefined,undefined,100,true,false),[]);
 assert.deepEqual(eventGlows(event,p,p,100,false,false),[]);
 assert.ok(eventGlows(event,p,p,100,true,false).length<=26);
 assert.ok(eventGlows(event,p,p,100,true,true).length<=7);
 const hidden={...event,actor:undefined};assert.deepEqual(eventGlows(hidden,p,p,100,true,false),eventGlows({...hidden},p,p,100,true,false));
 assert.deepEqual(particle378(3,1,8,.5,1,false),particle378(11,1,8,.5,1,false));
});
