import test from "node:test";
import assert from "node:assert/strict";
import {fresh,view,unitStats,distance} from "../src/hex.js";
import {plan,tacticalStep} from "../src/tacticsAI.js";
import {map} from "../src/catalog.js";
import {defaultBuild} from "../src/growth.js";
const pos=(q:number,r:number)=>map.tiles.findIndex(t=>t.q===q&&t.r===r);
function board(id:number,targetId:number){
 const s=fresh("classic");for(const u of s.units){u.pos=-1;u.side=0;u.protection=false;}
 const a=s.units[id],t=s.units[targetId];Object.assign(a,{side:1,pos:pos(0,0),ap:8,moves:unitStats(a).mov,hit:false,build:{...defaultBuild(id),level:8,route:0}});Object.assign(t,{side:2,pos:pos(2,0)});s.order=[id,targetId];s.round=3;return {s,a,t};
}
test("pursuit leaves altar to reach a visible enemy rather than ending in place",()=>{const {s,a,t}=board(10,7);const n=tacticalStep(s,"pursuit");assert.ok(distance(n.units[10].pos,t.pos)<distance(a.pos,t.pos));assert.ok(n.units[10].ap>=0);});
test("pursuit chooses a visible target without any full state input",()=>{const {s}=board(11,5);const v=view(s,1);const p=plan(v,"pursuit");assert.ok(p.some(c=>c.action==="attack"||c.action==="skill"));assert.ok(p.every(c=>Number.isFinite(c.score)));});
test("fire mage does not pick an AoE when it would hit as many allies as foes",()=>{const {s,t}=board(11,5);const friend=s.units[9];Object.assign(friend,{side:1,pos:pos(1,1)});const p=plan(view(s,1),"objective");assert.ok(!p.some(c=>c.action==="branch8"));});

test("duel without altar has finite movement choices and can approach an unseen foe",()=>{const s=fresh("duel",[{starters:[5],bench:[]},{starters:[10],bench:[]}],{mode:1});const side=s.units[s.order[0]].side;const choices=plan(view(s,side),"pursuit");assert.ok(choices.some(c=>c.action==="move"));assert.ok(choices.every(c=>Number.isFinite(c.score)));});
