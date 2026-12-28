import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {roster} from '../src/hex';
const d=JSON.parse(readFileSync('public/balance357.json','utf8'));
test('357 report reflects unchanged current combat rules and roster',()=>{
 assert.equal(d.version,'3.0.57');
 for(const [name,hash] of Object.entries(d.sources)) assert.equal(createHash('sha256').update(readFileSync('src/'+name+'.ts')).digest('hex'),hash,name);
 assert.equal(d.heroes.length,12);
 for(const h of d.heroes){assert.notEqual(h.id,8);for(const field of ['hp','atk','matk','def','mdef','ap','mov','spd','rng'])assert.equal(h[field],(roster[h.id] as any)[field],h.name+' '+field);}
});
test('357 totals and all reciprocal pairs agree',()=>{
 assert.equal(d.current.total,684);assert.equal(d.all.total,1384);assert.equal(d.all.settled,1384);
 for(const stage of d.duels){assert.equal(stage.total,132);assert.equal(stage.rates.length,12);assert.equal(stage.matrix.length,132);
 for(const r of stage.rates){assert.equal(r.games,22);assert.equal(r.wins+r.losses+r.unfinished,r.games);}
 for(const m of stage.matrix){const reverse=stage.matrix.find((x:any)=>x.id===m.other&&x.other===m.id);assert.equal(m.wins,reverse.losses);assert.equal(m.losses,reverse.wins);assert.equal(m.wins+m.losses+m.unfinished,2);}
 }
});
test('357 equipment pair and full catalog audit integrity',()=>{
 assert.equal(d.gearAudit.count,72);assert.equal(d.gearAudit.audit.reduce((s:number,a:any)=>s+a.valid+a.invalid,0),3456);
 assert.equal(d.gearAudit.audit.reduce((s:number,a:any)=>s+a.invalid,0),36);
 for(const g of d.gear){assert.equal(g.games,48);assert.equal(g.beforeWins+g.improved-g.worsened,g.afterWins);assert.equal(g.heroes.length,12);assert.equal(g.meanCost,g.level===0?180:270);}
 assert.equal(d.teams.length,10);for(const t of d.teams)for(const s of t.stages)assert.equal(s.a+s.b+s.unfinished,2);
});
