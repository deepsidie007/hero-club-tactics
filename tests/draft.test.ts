import test from "node:test";
import assert from "node:assert/strict";
import {createDraft,lockDraft,draftView,validLineup,botLineup} from "../src/draft.js";
import {fresh,roster,view,play,distance} from "../src/hex.js";
import {map} from "../src/catalog.js";
const a={starters:[9,10,0],bench:[2,7]},b={starters:[11,12,5],bench:[1,6]};
test("valid draft is private and locks exactly three starters and two bench",()=>{
 const d=createDraft();assert.ok(validLineup(1,a));assert.ok(!validLineup(2,a));
 assert.ok(!validLineup(1,{starters:[9,9,0],bench:[2,7]}));
 const next=lockDraft(d,1,a);assert.ok("phase" in next);if(!("phase" in next))throw Error();
 assert.equal(draftView(next,2).lineup,null);assert.equal(draftView(next,2).opponentReady,true);
 assert.throws(()=>lockDraft(next,1,a));
 const battle=lockDraft(next,2,b);assert.ok("units" in battle);if(!("units" in battle))throw Error();
 for(const [side,l] of [[1,a],[2,b]] as const){
 assert.deepEqual(battle.units.filter(u=>u.side===side&&u.pos>=0&&u.id!==8).map(u=>u.id).sort(),[...l.starters].sort());
 assert.deepEqual(view(battle,side).bench.map(u=>u.id).sort(),[...l.bench].sort());
 }
 assert.equal(battle.version,2);
 assert.equal(battle.units[4].side,0);assert.equal(battle.units[8].pos,-1);
});
test("bot drafts only from own pool",()=>{for(let i=0;i<20;i++) for(const side of [1,2])assert.ok(validLineup(side,botLineup(side)))});
test("new hero skills resolve through authoritative combat",()=>{
 for(const id of [9,10,11,12]){
 const s=fresh("classic",[a,b]);for(const u of s.units)u.pos=-1;
 const u=s.units[id],t=s.units[id===12?5:id===11?0:11];
 u.pos=63;u.ap=8;u.hp-=15;u.protection=false;s.order=[id];s.round=2;
 const k=map.tiles.findIndex((x,i)=>distance(63,i)===1&&x.ap&&!x.spawn);t.pos=k;t.protection=false;t.hp-=20;
 const r=play(s,u.side,"skill",id===10?63:k);
 assert.ok(r.units[id].cd>0);
 if(id===10){assert.ok(r.units[id].guard);assert.ok(r.units[id].hp>u.hp)}
 else if(id===12)assert.ok(r.units[t.id].hp>t.hp);
 else{assert.ok(r.units[t.id].hp<t.hp);assert.ok(r.units[id].hit);if(id===11)assert.equal(r.units[t.id].slow,2);}
 }
});
