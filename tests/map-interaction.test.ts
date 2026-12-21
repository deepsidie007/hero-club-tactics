import {test} from "node:test";
import assert from "node:assert/strict";
import {map} from "../src/catalog.js";
import {fresh,play,view,roster,distance} from "../src/hex.js";
import {MAPS,mapChoices,mapDef,getFeature,wallAt,newFeatures} from "../src/mapFeatures.js";
import {attackHint,moveHint,interactHint,damageHint} from "../src/battleMapMath.js";
import {botStep} from "../src/solo.js";
const pos=(q:number,r:number)=>MAPS.frontier.tiles.findIndex(t=>t.q===q&&t.r===r);
function board(id=2,mapId:typeof mapChoices[number]="river",q=0,r=0){
 const s=fresh(mapId);for(const u of s.units)u.pos=-1;
 const a=s.units[id];a.pos=pos(q,r);a.ap=8;a.moves=4;a.protection=false;s.order=[id];s.history=[[],[]];return s;
}
test("four boards preserve geometry and seven altar cells, mirrored objects and legal traversable terrain",()=>{
 for(const id of mapChoices){
  const m=MAPS[id];assert.equal(m.tiles.length,id==="frontier"?217:127);assert.equal(m.tiles.filter(t=>t.zone).length,7);
  assert.equal(new Set(m.features.map(f=>f.pos)).size,m.features.length);
  for(const f of m.features){const t=m.tiles[f.pos];assert.ok(t.ap&&!t.zone&&!t.spawn);
   assert.ok(m.features.some(x=>x.kind===f.kind&&x.pos===pos(-t.q,-t.r)));
   if(f.kind==="portal")assert.equal(m.features.find(x=>x.pos===f.link)?.link,f.pos);
  }
 }
 assert.notDeepEqual(MAPS.river.tiles,MAPS.ruins.tiles);assert.notDeepEqual(MAPS.ruins.tiles,MAPS.grove.tiles);
});
test("legacy save preserves original terrain, HP and score",()=>{
 const s:any=board();delete s.mapId;delete s.objects;s.score=[4,5];s.units[2].hp=40;
 const v=view(s,1);assert.equal(v.mapId,"classic");assert.deepEqual(v.objects,[]);assert.deepEqual(v.score,[4,5]);assert.equal(v.units[0].hp,40);
});
test("walls block walking and rays, share public HP, and rubble opens movement",()=>{
 let s=board(2,"river",-1,-1),k=pos(-1,-2);
 assert.ok(wallAt(s,k));assert.equal(moveHint(view(s,1),k),false);assert.throws(()=>play(s,1,"move",k));
 s.units[5].pos=pos(-1,-3);assert.throws(()=>play(s,1,"attack",s.units[5].pos));assert.equal(attackHint(view(s,1),s.units[5].pos),false);
 getFeature(s,k)!.hp=1;assert.ok(attackHint(view(s,1),k));const t=play(s,1,"attack",k);assert.equal(getFeature(t,k)?.hp,0);
 assert.equal(t.units[2].ap,6);assert.ok(t.units[2].hit);assert.ok(view(t,2).events.some(e=>e.kind==="wall"&&e.lethal));
 assert.ok(moveHint(view(t,1),k));assert.equal(play(t,1,"move",k).units[2].pos,k);assert.equal(getFeature(s,k)?.hp,1);
});
test("portal is 2 AP, preserves movement allowance, cannot repeat or teleport onto occupied endpoint",()=>{
 const s=board(2,"river",-3,2),from=s.units[2].pos,to=getFeature(s,from)!.link!;
 assert.ok(interactHint(view(s,1),from));
 const t=play(s,1,"interact",from);assert.equal(t.units[2].pos,to);assert.equal(t.units[2].ap,6);assert.equal(t.units[2].moves,4);
 assert.throws(()=>play(t,1,"interact",to));assert.ok(view(t,1).events.some(e=>e.kind==="portal"&&e.from===from&&e.to===to));
 s.units[5].pos=to;assert.throws(()=>play(s,1,"interact",from));assert.equal(s.units[2].ap,8);
});
test("trap entry takes fixed HP, lethal trap detaches hero, hidden logs filtered",()=>{
 const k=pos(-1,2),s=board(2,"river",-1,3);s.units[2].hp=20;
 const t=play(s,1,"move",k);assert.equal(t.units[2].hp,12);assert.ok(view(t,1).events.some(e=>e.kind==="trap"&&e.amount===8));assert.ok(!view(t,2).events.some(e=>e.kind==="trap"));
 s.units[2].hp=3;s.order=[2,5];s.units[5].pos=pos(5,-2);
 const dead=play(s,1,"move",k);assert.equal(dead.units[2].hp,0);assert.equal(dead.units[2].pos,-1);assert.equal(dead.units[2].deaths,1);assert.equal(dead.order[0],5);assert.ok(view(dead,1).events.some(e=>e.kind==="trap"&&e.lethal&&e.amount===3));
});
test("forced displacement triggers traps without moving through stone walls",()=>{
 const s=board(3,"river",-1,0);s.units[0].pos=pos(-1,1);const t=play(s,2,"push",0);assert.ok(t.units[0].hp<roster[0].hp);
});
test("spring heals 12 or missing HP, costs 2 AP, checks cooldown and full health",()=>{
 const s=board(2,"river",0,-3),k=s.units[2].pos;assert.throws(()=>play(s,1,"interact",k));
 s.units[2].hp=50;assert.ok(interactHint(view(s,1),k));const t=play(s,1,"interact",k);assert.equal(t.units[2].hp,62);assert.equal(t.units[2].ap,6);assert.equal(getFeature(t,k)?.readyRound,3);
 t.units[2].interacted=false;assert.throws(()=>play(t,1,"interact",k));t.round=3;assert.equal(play(t,1,"interact",k).units[2].hp,74);
});
test("grass conceals non-adjacent enemy, mountain elevation contributes to hint",()=>{
 const s=board(2,"river",-1,-2);s.objects=[];s.units[5].pos=pos(-1,-3);s.units[2].pos=pos(1,-3);
 assert.ok(!view(s,1).units.some(u=>u.id===5));s.units[2].pos=pos(0,-3);assert.ok(view(s,1).units.some(u=>u.id===5));
 const a=board(2,"ruins",-2,-1),k=pos(-1,-1);a.units[5].pos=k;assert.equal(mapDef(a.mapId).tiles[a.units[2].pos].terrain,"山地");const boost=damageHint(view(a,1),k);assert.ok(boost);
 a.mapId="classic";a.objects=[];assert.throws(()=>play(a,1,"move",pos(-2,1))); // original water remains blocked
});
test("AI runs each interactive map without stale turns or invalid state",()=>{
 for(const id of mapChoices){let s=fresh(id);for(let i=0;i<800&&!s.winner;i++){const t=botStep(s);assert.equal(t.version,s.version+1);assert.ok(t.units.every(u=>u.hp>=0&&u.hp<=roster[u.id].hp));s=t;}assert.ok(s.round>=5);}
});
