import test from "node:test";
import assert from "node:assert/strict";
import {cuesFor,appendCues,cueDuration,routeSample,routeStepMs,impactDelay,visualStatus,effectDensity} from "../src/combatVisual332.js";
import {extendedTiles} from "../src/mapFeatures.js";
import type {BattleEvent} from "../src/battleEvents.js";
const k=(q:number,r:number)=>extendedTiles.findIndex(t=>t.q===q&&t.r===r);
const m=(seq:number,q:number,r:number,q2:number,r2:number,revision=2,actor=2):BattleEvent=>({kind:"move",revision,round:1,sequence:seq,actor,from:k(q,r),to:k(q2,r2)});
test("contiguous same-revision visible moves form one path with per-step timing",()=>{
 const es=[m(0,0,0,1,0),m(1,1,0,1,1),m(2,1,1,0,1)];
 const copy=structuredClone(es),cs=cuesFor(es);assert.equal(cs.length,1);assert.deepEqual(cs[0].path,[k(0,0),k(1,0),k(1,1),k(0,1)]);assert.deepEqual(es,copy);assert.equal(cueDuration(cs[0]),3*routeStepMs);
 const points=[{x:0,y:0},{x:64,y:0},{x:32,y:50}];assert.equal(routeSample(points,90).x,32);assert.equal(routeSample(points,180).segment,1);assert.notEqual(routeSample(points,0).direction,routeSample(points,180).direction);assert.deepEqual([routeSample(points,400).x,routeSample(points,400).y],[32,50]);
});
test("never join across fog, portal, traps, different actors, missing sequence or nonadjacent displacement",()=>{
 const first=m(0,0,0,1,0),next=m(2,1,0,1,1);
 for(const kind of ["vanish","appear","portal","trap","strike"] as const){const mid:BattleEvent={revision:2,round:1,sequence:1,kind,actor:2};assert.equal(cuesFor([first,mid,next]).length,3);}
 assert.equal(cuesFor([first,next]).length,2);assert.equal(cuesFor([first,m(1,1,0,1,1,3)]).length,2);assert.equal(cuesFor([first,m(1,1,0,1,1,2,5)]).length,2);assert.equal(cuesFor([m(0,0,0,3,0)])[0].path,undefined);
 const absent:BattleEvent={kind:"move",actor:2,revision:2,round:1,sequence:0,to:k(1,0)};assert.equal(cuesFor([absent])[0].path,undefined);
});
test("queue bounds preserve in-flight cue and strike delays use only visible source and target",()=>{
 const active=cuesFor([m(0,0,0,1,0)]),incoming=Array.from({length:30},(_,i)=>({...m(0,0,0,1,0,i+3),kind:"guard" as const}));
 const q=appendCues(active,incoming);assert.equal(q.length,24);assert.equal(q[0],active[0]);assert.equal(q.at(-1)?.event.revision,32);
 const e:BattleEvent={...m(0,0,0,1,0),kind:"strike",target:5,lethal:true};assert.equal(impactDelay(e,true),220);assert.equal(impactDelay(e,false),145);assert.equal(impactDelay({...e,from:undefined},true),0);assert.equal(impactDelay({...e,to:undefined},true),0);assert.equal(cueDuration({event:e},220),840);
});
test("status aura only reflects actual supplied status; compact option validated",()=>{assert.deepEqual(visualStatus({bleed:2,burn:1,stun:1,root:1,wards:[{amount:4}],slows:[{amount:2}],hot:1,rage:1}),["bleed","burn","stun","root","shield","slow","heal","rage"]);assert.deepEqual(visualStatus({}),[]);assert.equal(effectDensity("compact"),"compact");assert.equal(effectDensity("bad"),"full")});

test("opportunities resume travel quickly without clipping lethal hits or joining routes",()=>{
 const hit:BattleEvent={...m(1,1,-1,1,0,2,3),kind:"strike",strike:"opportunity",target:2};
 const cues=cuesFor([m(0,0,0,1,0),hit,m(2,1,0,2,0)]);
 assert.equal(cues.length,3);
 assert.equal(cueDuration(cues[1],impactDelay(hit,false)),300);
 assert.equal(cueDuration({event:{...hit,lethal:true}},145),765);
 assert.equal(cueDuration({event:{...hit,strike:"counter"}},145),625);
});
