import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,play,view,upgrade} from '../src/hex.js';
import {finishedReport,metricDamage,metricHeal,metricAltar,newMetrics} from '../src/matchStats.js';
import {mapDef} from '../src/mapFeatures.js';
const pos=(q:number,r:number)=>mapDef('duel').tiles.findIndex(t=>t.q===q&&t.r===r);
test('actual attack measures HP lost only and report remains hidden during play',()=>{
 const s=fresh('duel',[{starters:[5],bench:[]},{starters:[2],bench:[]}],{mode:1});
 const a=s.units[5],b=s.units[2];Object.assign(a,{pos:pos(0,0),ap:8,hit:false,protection:false});Object.assign(b,{pos:pos(1,0),hp:1,protection:false});s.order=[5,2];
 assert.equal(view(s,1).report,undefined);assert.equal(view(s,2).report,undefined);
 const n=play(s,1,'attack',b.pos);assert.equal(n.winner,1);assert.equal(n.metrics.heroes[5].damage,1);assert.equal(n.metrics.heroes[2].taken,1);assert.equal(n.metrics.heroes[5].kills,1);assert.equal(n.metrics.heroes[2].deaths,1);
 assert.deepEqual(view(n,1).report,view(n,2).report);assert.equal(view(JSON.parse(JSON.stringify(n)),2).report?.heroes.length,2);
});
test('old finished match is not represented as zero stats; resumed match marks coverage',()=>{
 const s=fresh();s.version=13;delete (s as any).metrics;upgrade(s);assert.equal(s.metrics.fromRevision,13);s.winner=1;assert.equal(finishedReport(s),undefined);s.version++;assert.equal(finishedReport(s)?.fromRevision,13);
});
test('friendly and environmental damage only count taken; effective heal credits provider; tied altar does not score',()=>{
 const m=newMetrics(),a={id:1,side:1},b={id:2,side:1},c={id:3,side:2};metricDamage(m,b,5,a);metricDamage(m,c,3);metricHeal(m,b,6,a);metricHeal(m,c,4);metricAltar(m,[a,c],0);metricAltar(m,[a,b],1);
 assert.equal(m.heroes[1].damage,0);assert.equal(m.heroes[2].taken,5);assert.equal(m.heroes[3].taken,3);assert.equal(m.heroes[1].healing,6);assert.equal(m.heroes[2].received,6);assert.equal(m.heroes[3].healing,0);assert.equal(m.heroes[1].altarRounds,2);assert.equal(m.heroes[1].scoringRounds,1);assert.equal(m.heroes[3].scoringRounds,0);
});
test('actual round end earns altar occupation and scoring contributions',()=>{
 const s=fresh('river',[{starters:[0,2,7],bench:[]},{starters:[3,5,6],bench:[]}],{mode:3});
 const tiles=mapDef('river').tiles,k=tiles.findIndex(t=>t.zone);
 s.units[0].pos=k;s.units[0].protection=false;s.order=[0];s.units[0].ap=8;
 const n=play(s,1,'end',0);assert.equal(n.score[0],1);assert.equal(n.metrics.heroes[0].altarRounds,1);assert.equal(n.metrics.heroes[0].scoringRounds,1);
});
