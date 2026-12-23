import test from "node:test";
import assert from "node:assert/strict";
import {fresh,play,view} from "../src/hex.js";
import {map} from "../src/catalog.js";
import {defaultBuild} from "../src/growth.js";
import {statusBadges,eventFocus,heavyImpact,cycleTarget,shortcutBlocked} from "../src/battleFeedback.js";
const pos=(q:number,r:number)=>map.tiles.findIndex(t=>t.q===q&&t.r===r);
function board(){const s=fresh("duel");for(const u of s.units){u.pos=-1;u.protection=false}const a=s.units[2],b=s.units[5];a.pos=pos(0,0);a.ap=8;b.pos=pos(1,0);a.build={...defaultBuild(2),equipment:{items:{戒指:{name:"暴击之戒",unlocked:0,level:0}}}};s.order=[2,5];s.history=[[],[]];return s}
test("critical flag is rolled by existing damage engine and appears only with visible target amount",()=>{
 const s=board(),old=Math.random;try{
 Math.random=()=>0;const critical=play(s,1,"attack",s.units[5].pos);
 Math.random=()=>.5;const normal=play(s,1,"attack",s.units[5].pos);
 for(const side of [1,2]){const x=view(critical,side).events.find(e=>e.kind==="strike"&&e.strike==="attack")!,y=view(normal,side).events.find(e=>e.kind==="strike"&&e.strike==="attack")!;assert.equal(x.critical,true);assert.equal(y.critical,undefined);assert.equal(x.amount,s.units[5].hp-critical.units[5].hp);assert.ok(x.amount!>y.amount!)}
 }finally{Math.random=old}
});
test("status badges show current visible values and distinguish concealment terrain from exposure",()=>{
 const s=board(),u=s.units[2];u.stun=1;u.root=1;u.shield=7;u.bleed=2;
 const labels=statusBadges(u,"草丛").map(b=>b.label);assert.ok(labels.includes("护盾 7"));assert.ok(labels.includes("眩晕"));assert.ok(labels.includes("禁锢"));assert.ok(labels.includes("遮蔽地形"));
 u.exposed=true;assert.ok(!statusBadges(u,"草丛").some(b=>b.label==="遮蔽地形"));
});
test("cinematic focus uses event coordinates only and does not follow hidden movement",()=>{
 const e={revision:1,round:1,sequence:0} as const;
 assert.equal(eventFocus({...e,kind:"strike",target:5,to:9,amount:2}),9);
 assert.equal(eventFocus({...e,kind:"strike",actor:2,from:8}),8);
 assert.equal(eventFocus({...e,kind:"move",from:1,to:2}),undefined);
 assert.equal(eventFocus({...e,kind:"skill"}),undefined);
 assert.ok(heavyImpact({...e,kind:"wall",lethal:true}));assert.ok(!heavyImpact({...e,kind:"strike",amount:15}));
});
test("target cycling and keyboard safety are deterministic",()=>{
 assert.equal(cycleTarget([5,9,12],9),12);assert.equal(cycleTarget([5,9,12],12),5);assert.equal(cycleTarget([],9),-1);
 const e={altKey:false,ctrlKey:false,metaKey:false,repeat:false,defaultPrevented:false,target:null};assert.ok(!shortcutBlocked(e));assert.ok(shortcutBlocked({...e,repeat:true}));assert.ok(shortcutBlocked({...e,ctrlKey:true}));
});
