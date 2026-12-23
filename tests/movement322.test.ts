import test from "node:test";
import assert from "node:assert/strict";
import {fresh,play,view,distance} from "../src/hex.js";
import {movementRoutes} from "../src/movement.js";
import {map} from "../src/catalog.js";
const pos=(q:number,r:number)=>map.tiles.findIndex(t=>t.q===q&&t.r===r);
function board(id:"classic"|"duel"="duel",p=pos(0,0)){
 const s=fresh(id);for(const u of s.units){u.pos=-1;u.protection=false;}
 const a=s.units[2];a.pos=p;a.ap=8;a.moves=4;a.side=1;s.order=[2];s.history=[[],[]];return s;
}
test("multi-step move uses shared route, cumulative AP and MOV, ordered journal",()=>{
 const s=board(),end=pos(0,3),r=movementRoutes(view(s,1)).get(end)!;
 assert.deepEqual(r.path,[pos(0,1),pos(0,2),end]);assert.equal(r.ap,3);assert.equal(r.steps,3);
 const snap=JSON.stringify(s),t=play(s,1,"move",end);
 assert.equal(t.units[2].pos,end);assert.equal(t.units[2].ap,5);assert.equal(t.units[2].moves,1);assert.equal(t.units[2].movedCount,3);assert.equal(t.version,s.version+1);
 assert.deepEqual(view(t,1).events.filter(e=>e.kind==="move").map(e=>e.to),r.path);assert.equal(JSON.stringify(s),snap);
});
test("AP, MOV, root and enemy camp are hard limits",()=>{
 const s=board();s.units[2].ap=2;assert.ok(!movementRoutes(view(s,1)).has(pos(0,3)));assert.throws(()=>play(s,1,"move",pos(0,3)));
 s.units[2].ap=8;s.units[2].moves=1;assert.ok(!movementRoutes(view(s,1)).has(pos(0,2)));assert.throws(()=>play(s,1,"move",pos(0,2)));
 s.units[2].moves=4;assert.ok(!movementRoutes(view(s,1)).has(pos(3,0)));s.units[2].root=1;assert.equal(movementRoutes(view(s,1)).size,0);
});
test("path detours visible obstacles, respects water and per-step cost",()=>{
 const s=board();s.objects=[{kind:"wall",pos:pos(0,1),hp:24}];
 const r=movementRoutes(view(s,1)).get(pos(0,2))!;
 assert.equal(r.steps,3);assert.equal(r.ap,3);assert.ok(!r.path.includes(pos(0,1)));assert.equal(play(s,1,"move",pos(0,2)).units[2].pos,pos(0,2));
 const river=board("classic",pos(-3,0));const all=movementRoutes(view(river,1));assert.ok(!all.has(pos(-2,-1)));for(const r of all.values())assert.ok(r.path.every(p=>map.tiles[p].ap));
});
test("hidden blocker does not leak through path previews and stops at last legal tile",()=>{
 const s=board("classic",pos(-3,0)),end=pos(-3,-3),hidden=pos(-3,-2);s.units[5].pos=hidden;s.units[5].side=2;s.order.push(5);
 const v=view(s,1);assert.ok(!v.units.some(t=>t.id===5));const r=movementRoutes(v).get(end)!;assert.ok(r.path.includes(hidden));
 const t=play(s,1,"move",end);assert.equal(t.units[2].pos,pos(-3,-1));assert.equal(t.units[2].ap,7);assert.equal(t.units[2].moves,3);
 assert.ok(view(t,1).events.some(e=>e.kind==="moveStop"));assert.ok(!view(t,2).events.some(e=>e.kind==="moveStop"));
});
test("all intermediate traps resolve, and lethal traps stop without reaching destination",()=>{
 const s=board();s.objects=[{kind:"trap",pos:pos(0,1)},{kind:"trap",pos:pos(0,2)}];const end=pos(0,3);
 const t=play(s,1,"move",end);assert.equal(t.units[2].hp,s.units[2].hp-16);assert.equal(view(t,1).events.filter(e=>e.kind==="trap").length,2);
 s.units[2].hp=7;s.units[5].pos=pos(-2,0);s.units[5].side=2;s.order.push(5);
 const dead=play(s,1,"move",end);assert.equal(dead.units[2].hp,0);assert.equal(dead.units[2].pos,-1);assert.equal(view(dead,1).events.filter(e=>e.kind==="move"&&e.actor===2).length,1);
});
test("visible ice decreases remaining MOV and taunt requires every step closer",()=>{
 const s=board();s.zones=[{owner:7,side:2,kind:"ice",pos:pos(0,1),radius:0,turns:2,value:0,granted:[]}];s.units[2].moves=3;
 const dest=pos(0,3),rs=movementRoutes(view(s,1));assert.ok(!rs.has(dest)||!rs.get(dest)!.path.includes(pos(0,1)));
 s.zones=[];s.units[0].side=2;s.units[0].pos=pos(0,3);s.units[2].taunt=true;
 for(const r of movementRoutes(view(s,1)).values()){let from=s.units[2].pos;for(const k of r.path){assert.ok(distance(k,s.units[0].pos)<distance(from,s.units[0].pos));from=k;}}
});
test("one-shot movement bonuses and extra AP cost are applied only to the first step",()=>{
 const s=board();s.units[2].gearFree=true;s.units[2].extraMoveAP=1;
 const goal=pos(0,3),r=movementRoutes(view(s,1)).get(goal)!;assert.equal(r.ap,3);
 const t=play(s,1,"move",goal);assert.equal(t.units[2].ap,5);assert.equal(t.units[2].gearFree,false);assert.equal(t.units[2].extraMoveAP,0);
});
test("leaving a melee hero triggers the same opportunity strike as individual steps",()=>{
 const s=board();s.units[5].pos=pos(1,0);s.units[5].side=2;s.order.push(5);
 const t=play(s,1,"move",pos(0,3));const ev=view(t,1).events.filter(e=>e.kind==="strike"&&e.strike==="opportunity");
 assert.equal(ev.length,1);assert.equal(t.units[2].hp,s.units[2].hp-ev[0].amount!);assert.equal(t.units[5].op,s.round);
});
