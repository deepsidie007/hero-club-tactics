import test from "node:test";
import assert from "node:assert/strict";
import {fresh,play,view,upgrade} from "../src/hex.js";
import {mapDef} from "../src/mapFeatures.js";
import {finishedReport} from "../src/matchStats.js";
import {analyzeHistory,apRate,reviewAdvice} from "../src/review367.js";
import type {Fixture} from "../src/season.js";
const pos=(q:number,r:number)=>mapDef("duel").tiles.findIndex(t=>t.q===q&&t.r===r);
test("actual attack consumes exact AP and remains hidden until finished",()=>{
 const s=fresh("duel",[{starters:[5],bench:[]},{starters:[2],bench:[]}],{mode:1});
 const a=s.units[5],b=s.units[2];Object.assign(a,{pos:pos(0,0),ap:8,hit:false,protection:false});Object.assign(b,{pos:pos(1,0),hp:1,protection:false});s.order=[5,2];
 assert.equal(view(s,1).report,undefined);assert.ok(!("metrics" in view(s,2)));
 const n=play(s,1,"attack",b.pos);assert.equal(n.winner,1);
 const r=finishedReport(n)!;assert.equal(r.tactical!.heroes[0].spent,2);assert.equal(r.tactical!.heroes[0].actions.attack,1);assert.equal(r.heroes.find(h=>h.id===5)?.damage,1);assert.deepEqual(view(n,1).report,view(n,2).report);
 assert.deepEqual(JSON.parse(JSON.stringify(r)),r);
});
test("explicit end counts unused AP; score moment links actual replay revision",()=>{
 const s=fresh("river",[{starters:[0,2,7],bench:[]},{starters:[3,5,6],bench:[]}],{mode:3});
 const k=mapDef("river").tiles.findIndex(t=>t.zone);s.units[0].pos=k;s.units[0].protection=false;s.order=[0];s.units[0].ap=5;s.score[0]=11;
 const n=play(s,1,"end",0);assert.equal(n.winner,1);
 const t=finishedReport(n)!.tactical!;assert.equal(t.heroes[0].unused,5);assert.equal(t.heroes[0].spent,0);assert.deepEqual(t.scoreMoments,[{round:1,revision:1,side:1,score:[12,0]}]);assert.equal(apRate(0,5),0);assert.equal(apRate(0,0),undefined);
});
test("legacy finished reports stay missing; legacy live telemetry has independent coverage marker",()=>{
 const s=fresh();s.version=5;delete s.metrics.tactical;upgrade(s);assert.equal(s.metrics.tactical!.fromRevision,5);s.winner=1;assert.equal(finishedReport(s)?.tactical,undefined);s.version++;assert.equal(finishedReport(s)?.tactical?.fromRevision,5);
});
test("invalid actions do not change source stats",()=>{const s=fresh();const before=JSON.stringify(s.metrics);assert.throws(()=>play(s,s.units[s.order[0]].side,"guard",0));assert.equal(JSON.stringify(s.metrics),before)});
test("history dedups current archive; filters formats and extra; separates starter vs participant cohorts and historical side",()=>{
 const base:Fixture={id:1,format:3,extra:false,result:1,participants:[[0,2,7],[3,5,6]]};
 const f2:Fixture={...base,id:2,result:2,starters:[[0,2,7],[3,5,6]]};
 const f3:Fixture={...base,id:3,result:0,format:5,extra:true};
 const f4:Fixture={...base,id:4,result:undefined};
 const current={number:2,fixtures:[base,f2,f3,f4]};
 const a=analyzeHistory(current,[current,{number:1,fixtures:[{...base,participants:[[3,5,6],[0,2,7]]}]}],0);
 assert.deepEqual(a.totals,{matches:3,wins:2,draws:0,losses:1});assert.equal(a.lineups.length,3);assert.equal(a.heroes.find(h=>h.id===0)?.matches,2);assert.equal(a.tacticalCoverage,0);assert.equal(a.basicCoverage,0);
 assert.equal(analyzeHistory(current,[current],1,{format:5,includeExtra:true}).totals.draws,1);assert.equal(analyzeHistory(current,[current],1,{format:5}).totals.matches,0);assert.ok(reviewAdvice(a).some(s=>s.includes("样本不足")));
});
test("partial reports are excluded from average coverage, complete rows retain zero as measured",()=>{
 const row={id:0,side:1,damage:0,taken:1,healing:0,received:0,kills:0,deaths:0,altarRounds:1,scoringRounds:1,acted:2};
 const tactical={fromRevision:0,heroes:[{id:0,side:1,spent:2,unused:3,steps:1,actions:{attack:1},costs:{attack:2}}],scoreMoments:[]};
 const f:Fixture={id:1,format:1,extra:false,result:1,participants:[[0],[2]],report:{fromRevision:0,round:1,actions:2,heroes:[row],tactical}};
 const incomplete:Fixture={...f,id:2,report:{...f.report!,fromRevision:2,tactical:{...tactical,fromRevision:3}}};
 const d=analyzeHistory({number:1,fixtures:[f,incomplete]},[],0);assert.equal(d.basicCoverage,1);assert.equal(d.tacticalCoverage,1);assert.equal(d.heroes[0].reports,1);assert.equal(d.heroes[0].damage,0);assert.equal(d.heroes[0].spent,2);assert.equal(apRate(d.heroes[0].spent,d.heroes[0].unused),40);
});
test("multi-step movement counts actual steps and debits, including free first step",()=>{
 const s=fresh("duel");for(const u of s.units){u.pos=-1;u.protection=false;}
 const a=s.units[2];Object.assign(a,{pos:pos(0,0),ap:8,moves:4,side:1,gearFree:true});s.order=[2];
 const n=play(s,1,"move",pos(0,3));const t=n.metrics.tactical!.heroes[2];assert.equal(t.steps,3);assert.equal(t.actions.move,1);assert.equal(t.spent,2);assert.equal(t.costs.move,2);assert.equal(n.units[2].ap,6);
});
