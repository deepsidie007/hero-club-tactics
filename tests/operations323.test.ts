import test from "node:test";
import assert from "node:assert/strict";
import {fresh,play,view,distance} from "../src/hex.js";
import {map} from "../src/catalog.js";
import {movementRoutes,validateMovePath,nextMoveSteps,projectedMove} from "../src/movement.js";
import {attackHint} from "../src/battleMapMath.js";
import {plan} from "../src/tacticsAI.js";
const pos=(q:number,r:number)=>map.tiles.findIndex(t=>t.q===q&&t.r===r);
function board(){
 const s=fresh("duel");for(const u of s.units){u.pos=-1;u.protection=false;}
 const a=s.units[2];a.pos=pos(0,0);a.ap=8;a.moves=4;a.side=1;s.order=[2];s.history=[[],[]];return s;
}
test("explicit route uses ordered waypoints rather than default shortest path",()=>{
 const s=board(),path=[pos(1,0),pos(1,1),pos(0,2)],goal=path.at(-1)!;
 const v=view(s,1);assert.ok(nextMoveSteps(v,path.slice(0,2)).has(goal));const r=validateMovePath(v,path)!;assert.equal(r.ap,3);assert.equal(movementRoutes(v).get(goal)!.ap,2);
 const t=play(s,1,"move",goal,path);assert.equal(t.units[2].ap,5);assert.deepEqual(view(t,1).events.filter(e=>e.kind==="move").map(e=>e.to),path);
});
test("malformed path, wrong destination, nonadjacent path and AP overspend reject atomically",()=>{
 const s=board();const snap=JSON.stringify(s);
 for(const path of [[],[pos(0,2)],[pos(0,1),pos(0,0)],[999],["bad"],[pos(0,1)]])assert.throws(()=>play(s,1,"move",pos(0,2),path));
 assert.equal(JSON.stringify(s),snap);
 s.units[2].ap=1;assert.throws(()=>play(s,1,"move",pos(0,2),[pos(0,1),pos(0,2)]));
});
test("post-movement view preserves fog and uses remaining AP without mutating original",()=>{
 const s=board();s.units[5].pos=pos(0,3);s.units[5].side=2;s.order.push(5);
 const v=view(s,1),snap=JSON.stringify(v),r=movementRoutes(v).get(pos(0,1))!,projected=projectedMove(v,r)!;
 assert.equal(projected.units.find(x=>x.id===2)!.ap,7);assert.equal(projected.units.find(x=>x.id===2)!.pos,pos(0,1));assert.deepEqual(projected.units.map(x=>x.id),v.units.map(x=>x.id));
 assert.equal(JSON.stringify(v),snap);assert.equal(projectedMove(v,{...r,ap:8}),null);assert.ok(attackHint(projected,pos(0,3)));
});
test("AI ranks reachable multi-cell destinations without access to full state",()=>{
 const s=board();s.units[5].pos=pos(0,4);s.units[5].side=2;s.order.push(5);
 const v=view(s,1),routes=movementRoutes(v);const moves=plan(v,"pursuit").filter(c=>c.action==="move");
 assert.ok(moves.some(c=>distance(s.units[2].pos,c.k)>1));for(const c of moves)assert.ok(routes.has(c.k));
});
