import test from "node:test";
import assert from "node:assert/strict";
import {analyzeLineup371,matchup371,scoutingInput} from "../src/lineupAnalysis371.js";
import {initialBuild,createRecruit,recruitPool} from "../src/recruitment.js";
import {initialSeason,applySeason,seasonView} from "../src/season.js";
import {unitStats} from "../src/hex.js";
import {seasonMaps} from "../src/mapFeatures.js";
import type {TacticDraft,TacticalHero} from "../src/tactics366.js";
const hero=(id:number,level=1,route:0|1|null=null):TacticalHero=>({id,build:{...initialBuild(id),level,route}});
const d=(format:1|3|5,starters:number[],bench:number[]=[]):TacticDraft=>({format,starters,bench});
test("stat totals use real battle values, exclude bench and wolf, report only unlocked talents",()=>{
 const own=[hero(0,6,1),hero(6,4,0),hero(3,2),hero(12,8,0)],draft=d(3,[0,6,3],[12]);
 const a=analyzeLineup371(draft,own);
 assert.equal(a.total.ap,own.slice(0,3).reduce((s,h)=>s+unitStats(h).ap,0));
 assert.equal(a.total.hp,own.slice(0,3).reduce((s,h)=>s+unitStats(h).hp,0));
 assert.equal(a.selected[0].stats.atk,unitStats(own[0]).atk);
 assert.deepEqual(a.selected[0].talents.map(n=>n.name),["盾击","破甲"]);
 assert.equal(a.combos.some(c=>c.title==="承压与续航"),true);
 assert.equal(a.combos.some(c=>c.title==="位移与封路"),false);
 assert.equal(a.selected[3].isStarter,false);
});
test("healing counter requires actually unlocked nodes; no 1v1 team combos",()=>{
 const enemy=analyzeLineup371(d(1,[7]),[hero(7)]);
 const low=analyzeLineup371(d(1,[10]),[hero(10)]);
 const high=analyzeLineup371(d(1,[10]),[hero(10,4,1)]);
 assert.equal(low.antiheal.length,0);assert.equal(high.antiheal.length,1);
 assert.equal(low.combos.length,0);assert.match(matchup371(low,enemy).tips[0],/未解锁/);
 assert.match(matchup371(high,enemy).tips[0],/已解锁/);
 assert.equal(matchup371(analyzeLineup371(d(3,[10]),[hero(10)]),enemy).available,false);
});
test("real season view protects hidden lineup for both sides, then compares locked snapshots",()=>{
 let s=initialSeason();s.recruit=createRecruit(12,5,7,0,1000);s.recruit.signed=recruitPool(12).map((id,i)=>({id,owner:i<6?0:1,price:30,build:initialBuild(id),played:0,history:[]}));s.recruit.phase="management";s.fixtures=[{id:1,format:3,extra:false}];
 const act=(side:0|1,b:any)=>{s=applySeason(s,side,b,1000,n=>n-1)};
 act(0,{action:"prepare"});act(0,{action:"ban",mapId:seasonMaps[3][0]});act(1,{action:"ban",mapId:seasonMaps[3][1]});
 const a=[0,1,2],b=[6,7,9];
 act(0,{action:"lineup",starters:a,bench:[3]});
 for(const side of [0,1] as const){const v=seasonView(s,side);const x=scoutingInput(d(3,side===0?a:b),v.owned,v.current,side);assert.equal(v.current?.revealed,null);assert.equal(x.opponent,null);assert.equal(x.locked,side===0);}
 const forged={...seasonView(s,0).current!,revealed:[s.current!.lineups[0],{starters:b,bench:[]}]};
 assert.equal(scoutingInput(d(3,a),[],forged,0).opponent,null);
 act(1,{action:"lineup",starters:b,bench:[10]});
 for(const side of [0,1] as const){const v=seasonView(s,side);const x=scoutingInput(d(3,[]),[],v.current,side);assert.ok(x.opponent);assert.deepEqual(x.ownDraft.starters,side===0?a:b);assert.deepEqual(x.opponent.draft.starters,side===0?b:a);assert.equal(x.own.length,4);assert.equal(x.opponent.heroes.length,4);const m=matchup371(analyzeLineup371(x.ownDraft,x.own),analyzeLineup371(x.opponent.draft,x.opponent.heroes));assert.equal(m.order.length,6);}
});
test("missing or illegal snapshot never substituted with guessed level or gear",()=>{
 const x=scoutingInput(d(3,[]),[],{phase:"deploy",revealed:[{starters:[0,1,2],bench:[],builds:{0:initialBuild(0)}},{starters:[6,7,9],bench:[]}]},0);
 assert.equal(x.own.length,1);assert.equal(x.opponent?.heroes.length,0);
 assert.equal(matchup371(analyzeLineup371(x.ownDraft,x.own),analyzeLineup371(x.opponent!.draft,x.opponent!.heroes)).available,false);
});
