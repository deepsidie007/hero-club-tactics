import test from "node:test";
import assert from "node:assert/strict";
import {fresh,play,view,roster} from "../src/hex.js";
import {map} from "../src/catalog.js";
import {defaultBuild,branchNodes} from "../src/growth.js";
import {skillTitle,skillTheme} from "../src/skillPresentation.js";
import {castCandidates,castArea,skillDamageHint} from "../src/battleMapMath.js";
const pos=(q:number,r:number)=>map.tiles.findIndex(t=>t.q===q&&t.r===r);
function board(id:number,level=2,route:0|1|null=null){
 const s=fresh("classic");for(const u of s.units){u.pos=-1;u.protection=false;}
 const a=s.units[id];a.side=1;a.pos=pos(0,0);a.ap=8;a.moves=4;a.build={...defaultBuild(id),level,route};
 const t=s.units[5];t.side=2;t.pos=pos(1,0);s.order=[id,5];if(id===5){s.units[0].pos=pos(1,0);s.units[0].side=2;s.order=[id,0];}
 return s;
}
test("all hero cores and implemented branch names resolve from canonical data",()=>{
 const ids=roster.flatMap((h,id)=>"core" in h?[id]:[]);assert.equal(new Set(ids.map(skillTheme)).size,12);
 for(const id of ids){const h=roster[id];assert.equal(skillTitle({actor:id}),id===3?"引力":"core" in h?h.core:"技能");}
 for(const [id,nodes] of Object.entries(branchNodes))for(const n of nodes)assert.equal(skillTitle({actor:Number(id),skillLevel:n.level,skillRoute:n.route}),n.name);
 assert.equal(skillTitle({actor:3,push:true}),"斥力");assert.equal(skillTitle({}),"技能");
});
test("branch events carry the skill identity without revealing target position to rival",()=>{
 const s=board(2,4,0),k=pos(1,0);
 const next=play(s,1,"branch4",k);
 const e=view(next,1).events.find(e=>e.kind==="skill")!;
 assert.equal(skillTitle(e),"蓄力射击");assert.equal(e.skillRoute,0);assert.equal(e.skillLevel,4);
 const rival=view(next,2).events.find(e=>e.kind==="skill")!;
 assert.equal(rival.to,s.units[2].pos);
});
test("mirror shield event reflects net shield gain only and does not reveal hidden unit",()=>{
 const s=board(9);s.units[5].pos=-1;
 const next=play(s,1,"skill",s.units[9].pos);
 const e=view(next,1).events.find(e=>e.kind==="shield")!;
 assert.equal(e.target,9);assert.equal(e.amount,12);
 assert.equal(view(next,2).events.some(e=>e.kind==="shield"),false);
});
test("control event reports actual applied control on visible target",()=>{
 const s=board(0);const next=play(s,1,"skill",1<<5);
 assert.ok(view(next,1).events.some(e=>e.kind==="control"&&e.target===5&&e.status==="嘲讽"));
});
test("core and branch preview covers exact known cells and matches direct damage",()=>{
 const s=board(2,4,0),v=view(s,1),p=pos(1,0);
 assert.ok(castCandidates(v,4).includes(p));assert.deepEqual(castArea(v,4,p),[p]);
 const range=skillDamageHint(v,p,4)!;assert.ok(range&&range.min<=range.max);
 const next=play(s,1,"branch4",p);const strike=view(next,1).events.find(e=>e.kind==="strike"&&e.actor===2)!;
 assert.ok(strike.amount!>=range.min&&strike.amount!<=range.max);
 const star=board(3,8,1),w=view(star,1),c=pos(0,0);
 assert.equal(castArea(w,4,c,0).length,9);
 assert.notDeepEqual(castArea(w,4,c,0),castArea(w,4,c,1));
 assert.equal(castArea(w,8,c).length,19);
});
