import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,play,view,upgrade,roster,unitStats} from '../src/hex.js';
import {plan} from '../src/tacticsAI.js';
import {map} from '../src/catalog.js';
import {damageHint} from '../src/battleMapMath.js';
const pos=(q:number,r:number)=>map.tiles.findIndex(t=>t.q===q&&t.r===r);
const ids=roster.map((_,i)=>i).filter(i=>i!==8);
test('12 distinct hero base budgets, wolf 4, refreshed independently each activation',()=>{
 assert.deepEqual(ids.map(i=>roster[i].ap),[7,5,9,8,8,5,6,7,8,9,8,9]);assert.equal(roster[8].ap,4);
 for(const id of ids){const other=id===0?2:0;let s=fresh('duel',[{starters:[id],bench:[]},{starters:[other],bench:[]}],{mode:1});for(let i=0;i<6;i++){const a=s.units[s.order[0]];assert.equal(a.ap,unitStats(a).ap);assert.equal(a.gearAP,unitStats(a).ap);s=play(s,a.side,'end',0)}}
});
test('legacy active AP migrates once preserving already spent amount, clears retired guard without touching HP or build',()=>{
 const s=fresh();const legacy:any=structuredClone(s);delete legacy.actionRulesVersion;legacy.units[2].ap=5;legacy.units[5].guard=true;const hp=legacy.units[5].hp,build=structuredClone(legacy.units[5].build);
 upgrade(legacy);assert.equal(legacy.units[2].ap,6);assert.equal(legacy.units[5].guard,false);assert.equal(legacy.units[5].hp,hp);assert.deepEqual(legacy.units[5].build,build);upgrade(legacy);assert.equal(legacy.units[2].ap,6);
});
test('retired guard is rejected by authority, absent from AI and cannot grant defense',()=>{
 const s=fresh();for(const u of s.units){u.pos=-1;u.protection=false}const a=s.units[2],b=s.units[5];a.pos=pos(0,0);b.pos=pos(1,0);s.order=[2,5];const clean=damageHint(view(s,1),b.pos);b.guard=true;assert.deepEqual(damageHint(view(s,1),b.pos),clean);assert.throws(()=>play(s,1,'guard',0),/主动防御已取消/);assert.ok(!plan(view(s,1),'pursuit').some(c=>c.action==='guard'));
});
test('low AP melee cannot move four tiles and still attack; movement cap remains independent',()=>{
 const s=fresh();for(const u of s.units){u.pos=-1;u.protection=false}const a=s.units[5],b=s.units[2];a.pos=pos(-1,0);a.ap=roster[5].ap;a.moves=4;b.pos=pos(3,1);s.order=[5,2];
 const t=play(s,2,'move',pos(3,0));assert.equal(t.units[5].ap,1);assert.equal(t.units[5].moves,0);assert.equal(t.units[5].pos,pos(3,0));assert.throws(()=>play(t,2,'attack',b.pos));assert.throws(()=>play(t,2,'move',pos(2,0)));
});
