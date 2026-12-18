import test from "node:test";
import assert from "node:assert/strict";
import {map} from "../src/catalog.js";
import {fresh,play,view,distance,ray} from "../src/hex.js";
import {appendEvent,EVENT_LIMIT,eventKey,type Journal} from "../src/battleEvents.js";
import {skillHint} from "../src/battleMapMath.js";
const pos=(q:number,r:number)=>map.tiles.findIndex(t=>t.q===q&&t.r===r);
function board(id:number){
  const s=fresh();
  s.history=[[],[]];
  for(const u of s.units)u.pos=-1;
  const a=s.units[id];a.pos=pos(0,0);a.ap=8;a.moves=4;
  s.order=[id];return s;
}
test("attack, counter and opportunity are authoritative ordered events with actual HP damage",()=>{
  const s=board(2),k=pos(1,0);s.units[5].pos=k;s.order.push(5);
  const before=JSON.stringify(s);let t=play(s,1,"attack",k);
  assert.equal(JSON.stringify(s),before);
  for(const side of [1,2]){
    const ev=view(t,side).events.filter(e=>e.kind==="strike");
    assert.equal(ev.length,2);
    assert.deepEqual(ev.map(e=>e.strike),["attack","counter"]);
    assert.deepEqual(ev.map(e=>e.amount),[s.units[5].hp-t.units[5].hp,s.units[2].hp-t.units[2].hp]);
    assert.deepEqual(ev.map(eventKey),["1:0","1:1"]);
  }
  const old=t;t=play(t,1,"move",pos(-1,0));
  const ev=view(t,1).events.filter(e=>e.revision===2);
  assert.equal(ev[0].strike,"opportunity");assert.equal(ev[0].amount,old.units[2].hp-t.units[2].hp);
  assert.equal(ev.at(-1)?.kind,"move");assert.equal(ev.at(-1)?.to,pos(-1,0));
});
test("lethal strike records actual removed HP and death before detachment",()=>{
  const s=board(2),k=pos(1,0);s.units[5].pos=k;s.units[5].hp=1;s.order.push(5);
  const t=play(s,1,"attack",k),e=view(t,1).events.find(e=>e.kind==="strike")!;
  assert.equal(e.lethal,true);assert.equal(e.amount,1);assert.equal(e.to,k);assert.equal(e.target,5);
  assert.equal(t.units[5].pos,-1);
});
test("hidden opponent movements and initiative never enter another player's journal",()=>{
  const s=fresh();assert.equal(view(s,2).actor,null);assert.ok(!view(s,2).initiative.includes(2));
  const t=play(s,1,"move",pos(-3,0));
  assert.ok(view(t,1).events.some(e=>e.kind==="move"&&e.actor===2));
  assert.ok(!view(t,2).events.some(e=>e.actor===2||e.target===2));
  assert.ok(!view(t,2).initiative.includes(2));
});
test("a shot from a concealed attacker reports real damage to its victim without source identity or position",()=>{
  const s=board(1),cells=map.tiles;
  const pair=cells.flatMap((a,i)=>a.terrain==="森林"&&!a.spawn?cells.flatMap((b,j)=>
    b.terrain==="平原"&&!b.spawn&&distance(i,j)===2&&!ray(i,j).some(k=>cells[k].terrain==="山地")?[[i,j]]:[]):[])[0];
  assert.ok(pair);const [a,b]=pair;
  s.units[1].pos=a;s.units[7].pos=b;s.order.push(7);
  assert.ok(!view(s,1).units.some(x=>x.id===1));
  const t=play(s,2,"attack",b),ev=view(t,1).events.find(e=>e.kind==="strike")!;
  // The normal attack exposes a forest caster AFTER strike resolution.
  // Playback must never reveal its source before the engine did.
  assert.ok(ev);assert.equal(ev.target,7);assert.equal(ev.amount,s.units[7].hp-t.units[7].hp);
  assert.equal(ev.actor,undefined);assert.equal(ev.from,undefined);
  assert.ok(view(t,1).units.some(x=>x.id===1));
});
test("scout aim remains private even when caster is visible, and invalid actions do not append",()=>{
  const s=board(2),k=pos(-1,0);s.units[5].pos=pos(1,0);s.order.push(5);
  const caster=s.units[2].pos;assert.ok(view(s,2).units.some(u=>u.id===2));
  assert.throws(()=>play(s,1,"skill",pos(-6,0)));
  assert.equal(s.history[0].length,0);
  const t=play(s,1,"skill",k);
  assert.equal(view(t,1).events.find(e=>e.kind==="skill")?.to,k);
  assert.equal(view(t,2).events.find(e=>e.kind==="skill")?.to,caster);
});
test("old save auto-upgrade preserves score and HP and per-player journal is bounded",()=>{
  const s:any=fresh();delete s.history;s.score=[3,2];s.units[2].hp=60;
  const t=play(s,1,"move",pos(-3,0));assert.deepEqual(t.score,[3,2]);assert.equal(t.units[2].hp,60);
  assert.ok(view(t,1).events.length);
  const history:Journal=[[],[]];for(let i=1;i<=100;i++)appendEvent(history,1,i,1,{kind:"move",actor:2,from:1,to:2});
  assert.equal(history[0].length,EVENT_LIMIT);assert.equal(history[0][0].revision,37);assert.equal(history[1].length,0);
});
test("visible skill candidate hints follow core skill restrictions",()=>{
  const s=board(3),k=pos(3,0);s.units[0].pos=k;s.order.push(0);
  const v=view(s,2);assert.ok(skillHint(v,k));assert.ok(!skillHint(v,pos(0,0)));
  const t=play(s,2,"skill",k);assert.equal(t.units[0].pos,pos(1,0));assert.equal(skillHint(view(t,2),pos(1,0)),false);
});
test("public altar event recorded for both seats; ready bench hero revives privately",()=>{
  const s=board(2);s.score=[11,0];
  const t=play(s,1,"end",0);assert.equal(t.winner,1);
  for(const side of [1,2])assert.ok(view(t,side).events.some(e=>e.kind==="score"&&e.side===1&&e.amount===12));
  const r=board(2);r.units[5].hp=0;r.units[5].ready=2;
  const next=play(r,1,"end",0);
  assert.ok(view(next,2).events.some(e=>e.kind==="revive"&&e.actor===5));
  assert.ok(!view(next,1).events.some(e=>e.kind==="revive"&&e.actor===5));
});
