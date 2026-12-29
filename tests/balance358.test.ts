import test from "node:test";
import assert from "node:assert/strict";
import {fresh,play,view,unitStats,distance} from "../src/hex.js";
import {gearSummary,gearState,penetration,validLoadout,templates,useGear} from "../src/equipment.js";
import {defaultBuild,packTargets} from "../src/growth.js";
import {attackHint,branchHint,damageHint,skillHint} from "../src/battleMapMath.js";
import {map} from "../src/catalog.js";
const pos=(q:number,r:number)=>map.tiles.findIndex(t=>t.q===q&&t.r===r);
const item=(name:string,level=0)=>({name,level,unlocked:level});
function board(id:number,foe=5,mode:1|3=1){
 const s=fresh(mode===1?"duel":"classic",[{starters:[id],bench:[]},{starters:[foe],bench:[]}],{mode});
 for(const u of s.units){u.pos=-1;u.protection=false;u.ap=0;u.skip=0;}
 const a=s.units[id],t=s.units[foe];a.pos=pos(0,0);a.ap=8;a.moves=unitStats(a).mov;a.build={...defaultBuild(id),level:8,route:0};t.pos=pos(1,0);t.counter=true;s.order=[id,foe];return {s,a,t};
}
test("358 Morningstar +0..+3 legal for every hero, conditional penetration clamps each strike",()=>{
 for(const id of [0,1,2,3,4,5,6,7,9,10,11,12])for(let level=0;level<4;level++){
  const l={items:{武器:item("晨星",level)}};assert.ok(validLoadout(id,l));const u={id,build:{equipment:l},...gearState()};
  const magic=[1,3,7,11].includes(id);assert.equal(penetration(u,magic,true,3).flat,3);useGear(u,"首击破防");
  assert.equal(penetration(u,magic,true,3).flat,Number(level>0));assert.equal(penetration(u,magic,false,3,3).flat,3);
 }
});
test("358 all 72 single items at all four unlock levels legal, static cap still enforced",()=>{
 for(const id of [0,1,2,3,4,5,6,7,9,10,11,12])for(const row of templates)for(let level=0;level<4;level++)assert.ok(validLoadout(id,{items:{[row[0]]:item(row[1],level)}}),row[1]);
 const l={items:{武器:item("裂隙",3),戒指:item("尖晶戒",3)}};
 // Explicit independent assertion using real parsed static bonuses where available.
 const g=gearSummary(0,l);assert.equal(g.bonus.phys+g.bonus.magic,4);assert.ok(g.issues.includes("常驻固定穿透超过3"));assert.equal(validLoadout(0,l),false);
});
test("358 temporarily recalled live wolf does not regain HP",()=>{
 const {s,a,t}=board(1,5,3);const w=s.units[8];w.side=1;w.pos=pos(-5,0);w.hp=17;
 a.pos=pos(2,0);t.pos=pos(4,0);
 const mover=s.units[2];mover.side=1;mover.pos=pos(-3,0);mover.ap=8;mover.moves=4;mover.protection=false;s.order=[2,1,5];
 // Simulate a completely blocked landing zone while the live wolf is far away.
 s.objects=map.tiles.flatMap((_,k)=>distance(k,a.pos)<=2&&k!==a.pos?[{kind:"wall" as const,pos:k,hp:24}]:[]);
 const recalled=play(s,1,"move",pos(-3,1));assert.equal(recalled.units[8].pos,-1);assert.equal(recalled.units[8].wolfRecall,true);assert.equal(recalled.units[8].hp,17);
 const loaded=JSON.parse(JSON.stringify(recalled));loaded.objects=loaded.objects.filter((f:any)=>f.pos!==pos(1,0));
 const next=play(loaded,1,"move",pos(-3,2));assert.equal(next.units[8].hp,17);assert.equal(next.units[8].pos,pos(1,0));assert.equal(next.units[8].wolfRecall,false);
});
test("358 wind scan hint rejects out-of-duel board, damage estimate capped at remaining HP",()=>{
 const {s,a,t}=board(2);a.pos=pos(3,0);t.pos=pos(2,0);t.hp=1;
 assert.equal(skillHint(view(s,1),pos(5,0)),false);assert.throws(()=>play(s,1,"skill",pos(5,0)));
 a.pos=pos(1,0);const d=damageHint(view(s,1),t.pos);assert.ok(d);assert.equal(d.max,1);
});
test("358 engineer can rebuild own destroyed barrier; core and ultimate share cooldown in hint",()=>{
 const {s,a}=board(12);const k=pos(0,-1);s.objects=[{kind:"wall",pos:k,hp:0,maxHP:22,owner:12,turns:2}];
 assert.ok(skillHint(view(s,1),k));const x=play(s,1,"skill",k);assert.equal(x.objects.find(f=>f.pos===k)?.hp,22);
 a.branchCd[8]=2;assert.equal(skillHint(view(s,1),k),false);assert.throws(()=>play(s,1,"skill",k));a.branchCd[8]=0;
 assert.ok(branchHint(view(s,1),packTargets(k,pos(-1,0)),8));
});
test("358 burrow attack preview follows holder's actual side",()=>{
 const {s,a}=board(2,4);const k=pos(0,1);s.holes=[{pos:k,hp:20,done:true}];assert.equal(view(s,1).holeSide,2);assert.ok(attackHint(view(s,1),k));assert.doesNotThrow(()=>play(s,1,"attack",k));
 s.units[4].side=1;assert.equal(attackHint(view(s,1),k),false);
});
test("358 persisted battle schema preserves HP and initializes missing recall flag",()=>{
 const {s}=board(1);const x=JSON.parse(JSON.stringify(s));delete x.units[8].wolfRecall;x.units[8].hp=19;view(x,1);assert.equal(x.units[8].wolfRecall,false);assert.equal(x.units[8].hp,19);
});
