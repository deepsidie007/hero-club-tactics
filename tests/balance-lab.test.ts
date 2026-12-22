import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {roster} from '../src/hex.js';
const report=JSON.parse(readFileSync(new URL('../public/balance319.json',import.meta.url),'utf8'));
test('experimental values never modify the production roster',()=>{
 for(const p of report.profiles)for(const c of p.changes)for(const k of Object.keys(c.after))assert.equal((roster[c.id] as any)[k],c.before[k]);
 assert.equal(roster[8].atk,9);assert.equal(roster[8].hp,55);assert.equal(roster[2].atk,7);assert.equal(roster[5].hp,95);assert.equal(roster[12].atk,7);
});
test('duel matrix is reciprocal and every roster has exactly 22 observations per tier',()=>{
 for(const p of report.profiles)for(const t of p.tiers){assert.equal(t.rates.length,12);assert.equal(t.matrix.length,132);
  for(const r of t.rates)assert.equal(r.wins+r.losses+r.unfinished,22);
  for(const x of t.matrix){const y=t.matrix.find((m:any)=>m.a===x.b&&m.b===x.a);assert.equal(x.wins+x.losses+x.unfinished,2);assert.equal(x.wins,y.losses);assert.equal(x.losses,y.wins);assert.equal(x.unfinished,y.unfinished);}
 }
});
test('team and holdout amounts are explicit, never report unresolved as draws',()=>{
 assert.equal(report.holdout.length,4);
 for(const p of report.profiles){const matches=p.tiers.length*132+p.teams.reduce((s:number,t:any)=>s+t.total,0);assert.equal(p.total,matches);assert.ok(p.settled<=p.total);for(const t of p.teams){assert.equal(t.total,8);assert.ok(t.settled<=8);}}
 for(const h of report.holdout){assert.equal(h.total,132);assert.ok(h.settled<=132);}
});
