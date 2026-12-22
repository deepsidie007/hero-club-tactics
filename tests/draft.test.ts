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
test("candidate skills replace temporary placeholders",()=>{
 for(const id of [9,10,11,12]){
 const s=fresh("classic",[a,b]);for(const u of s.units){u.pos=-1;u.side=0;u.protection=false;}
 const u=s.units[id],foe=s.units[0];u.side=1;u.pos=id===12?0:63;u.ap=8;u.moves=3;s.order=[id];s.round=2;
 const k=id===12?1:map.tiles.findIndex((x,i)=>distance(u.pos,i)===1&&x.ap&&!x.spawn);
 const target=id===9?u.pos:k;
 if(id===11){foe.side=2;foe.pos=k;}
 const r=play(s,1,"skill",target);assert.ok(r.units[id].cd>0);
 if(id===9)assert.equal(r.units[id].wards[0].amount,12);
 if(id===10)assert.equal(r.units[id].pos,k);
 if(id===11){assert.ok(r.units[0].hp<foe.hp);assert.equal(r.units[0].burn,2);}
 if(id===12)assert.equal(r.objects.find(f=>f.owner===12)?.hp,18);
 }
});
