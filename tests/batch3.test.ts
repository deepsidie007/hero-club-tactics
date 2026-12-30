import test from "node:test";
import assert from "node:assert/strict";
import {fresh,play,unitStats,view,lineCells,distance} from "../src/hex.js";
import {defaultBuild,packTargets,branchNodes,validBuild} from "../src/growth.js";
import {map} from "../src/catalog.js";
import {absorb,ward} from "../src/status310.js";
const pos=(q:number,r:number)=>map.tiles.findIndex(t=>t.q===q&&t.r===r);
function board(id:number,route:0|1,level=8){
 const s=fresh("classic");for(const u of s.units){u.pos=-1;u.side=0;u.protection=false;}
 const a=s.units[id],t=s.units[5];Object.assign(a,{pos:pos(0,0),side:1,ap:8,moves:4,hit:false,build:{...defaultBuild(id),level,route:level<4?null:route}});a.hp=unitStats(a).hp;
 Object.assign(t,{pos:pos(1,0),side:2,ap:8,hp:95});s.order=[id,5];s.round=2;return {s,a,t};
}
test("four candidates have all 24 nodes and legal growth caps",()=>{for(let id=9;id<=12;id++){assert.equal(branchNodes[id].length,6);assert.ok(validBuild(id,{...defaultBuild(id),level:8,route:0}));}});
test("mirror only absorbs magic and strongest shield refreshes",()=>{const {s,a}=board(9,0);const r=play(s,1,"skill",a.pos);const u=r.units[9];assert.equal(u.wards[0].amount,16);assert.equal(u.cd,2);assert.equal(absorb(u,8),8);assert.equal(u.wards[0].amount,16);assert.equal(absorb(u,8,true),0);ward(u,"mirror",14,2,false,true);assert.equal(u.wards[0].amount,14);assert.equal(play(s,1,"branch8",a.pos).units[9].wards[0].amount,14);});
test("mirror offensive talents consume quota; magic break and stripping",()=>{const {s,t}=board(9,1);ward(t,"ordinary",10,2);const r=play(s,1,"branch4",t.pos);assert.equal(r.units[5].magicBreak,2);assert.equal(r.units[9].hit,true);assert.throws(()=>play(r,1,"attack",t.pos));const z=play(s,1,"branch8",t.pos);assert.ok(z.units[5].wards.reduce((n,w)=>n+w.amount,0)<10);});
test("night shadowstep costs AP not MOV, rejects root and occupied target",()=>{const {s,a,t}=board(10,0);const k=pos(0,1);const r=play(s,1,"skill",k);assert.equal(r.units[10].pos,k);assert.equal(r.units[10].ap,6);assert.equal(r.units[10].moves,a.moves);assert.throws(()=>play(s,1,"skill",t.pos));a.root=1;assert.throws(()=>play(s,1,"skill",k));});
test("night both routes attack once and apply correct wound",()=>{for(const route of [0,1] as const)for(const level of [4,8]){const {s,t}=board(10,route);const r=play(s,1,"branch"+level,t.pos);assert.equal(r.units[10].hit,true);assert.ok(r.units[5].hp<t.hp);if(route===1)assert.equal(r.units[5].wound,level===4?.35:.5);assert.throws(()=>play(r,1,"attack",t.pos));}});
test("flame missile applies burn and next action damage, no second attack",()=>{const {s,t}=board(11,0);const r=play(s,1,"skill",t.pos);assert.equal(r.units[5].burnDamage,3);assert.equal(r.units[5].burn,2);const hp=r.units[5].hp;const z=play(r,1,"end",0);assert.equal(z.units[5].hp,hp-3);assert.throws(()=>play(r,1,"attack",t.pos));});
test("flame area damages friend and foe; shared cooldown",()=>{const {s,t}=board(11,0);const friend=s.units[0];Object.assign(friend,{side:1,pos:pos(1,-1),hp:75});const r=play(s,1,"branch6",t.pos);assert.ok(r.units[0].hp<75);assert.ok(r.units[5].hp<95);assert.equal(r.units[11].branchCd[8],4);const z=play(s,1,"branch8",t.pos);assert.equal(z.units[5].burn,2);});
test("fire field and line share cooldown; triggers once per round and no AP",()=>{const {s,t}=board(11,1);const r=play(s,1,"branch4",t.pos);assert.equal(r.zones[0].value,4);assert.equal(r.units[11].branchCd[8],4);const z=play(r,1,"end",0);assert.equal(z.units[5].hp,91);assert.equal(z.zones[0].hits?.[5],1);const next=play(s,1,"branch8",packTargets(t.pos,0));assert.equal(next.zones[0].cells?.length,3);assert.equal(next.zones[0].value,6);});
test("engineer wall placement, repair, dual wall, attack quota and map restrictions",()=>{const {s,a,t}=board(12,0);const locations=map.tiles.flatMap((c,k)=>c.ap&&!c.zone&&!c.spawn&&distance(a.pos,k)<=2?[k]:[]);const k=locations[0],k2=locations[1];const r=play(s,1,"skill",k);assert.equal(r.objects.find(f=>f.owner===12)?.hp,22);assert.equal(r.units[12].hit,false);assert.throws(()=>play(s,1,"skill",a.pos));r.objects.find(f=>f.owner===12)!.hp=5;const fixed=play(r,1,"branch6",k);assert.equal(fixed.objects.find(f=>f.owner===12)?.hp,15);const dual=play(s,1,"branch8",packTargets(k,k2));assert.equal(dual.objects.filter(f=>f.owner===12).length,2);assert.equal(dual.units[12].cd,5);});
test("engineer attacks with physical stat and can pull",()=>{const {s,t}=board(12,1);t.pos=pos(2,0);const r=play(s,1,"branch4",t.pos);assert.ok(r.units[5].hp<t.hp);const p=play(s,1,"branch8",t.pos);assert.equal(distance(p.units[12].pos,p.units[5].pos),1);});
test("Skyfire uses the chosen cell once; lower levels retain standard effects",()=>{
 const {s,t}=board(11,0);
 const r=play(s,1,"branch8",t.pos);
 assert.deepEqual(view(r,1).events.filter(e=>e.skyfireCell!==undefined).map(e=>e.skyfireCell),[t.pos]);
 assert.ok(!view(play(s,1,"branch6",t.pos),1).events.some(e=>e.skyfireCell!==undefined));
});
