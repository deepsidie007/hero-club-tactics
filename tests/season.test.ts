import test from "node:test";
import assert from "node:assert/strict";
import {initialSeason,schedule,applySeason,seasonView,settle,eligibleRoster,prize,type Season,type Format} from "../src/season.js";
import {createRecruit,initialBuild,recruitPool,availableHeroes} from "../src/recruitment.js";
import {fresh,play,view,roster} from "../src/hex.js";
import {seasonMaps,mapDef,onBoard} from "../src/mapFeatures.js";
const rng=(n:number)=>n-1;
function filled():Season{
 const s=initialSeason();s.recruit=createRecruit(12,5,7,0,1000);s.recruit.signed=recruitPool(12).map((id,i)=>({id,owner:i<6?0:1,price:30,build:initialBuild(id),played:0,history:[]}));s.recruit.phase="management";return s;
}
function start(format:Format){
 let s=filled();s.fixtures=[{id:1,format,extra:false}];return applySeason(s,0,{action:"prepare"},1000,rng);
}
const act=(s:Season,side:0|1,b:any)=>applySeason(s,side,b,1000,rng);
test("12 signed hero IDs include 12 and exclude companion ID8; 8 trial unchanged",()=>{assert.deepEqual(availableHeroes(createRecruit(12,5,7,0,0)),[0,1,2,3,4,5,6,7,9,10,11,12]);assert.equal(availableHeroes(createRecruit(8,3,5,0,0)).length,8);assert.equal(eligibleRoster(filled().recruit),true)});
test("season has exactly 2/4/4 and 54 maximum points, double confirm",()=>{let s=filled();s=act(s,0,{action:"openSeason"});assert.equal(s.fixtures.length,0);s=act(s,1,{action:"openSeason"});assert.deepEqual([1,3,5].map(n=>s.fixtures.filter(f=>f.format===n).length),[2,4,4]);assert.equal(schedule(rng).length,10);assert.throws(()=>act(s,0,{action:"openSeason"}));});
for(const format of [1,3,5] as const)test(format+"V"+format+" private ban, lineup, deploy, mode and turn validation",()=>{
 let s=start(format);
 s=act(s,0,{action:"ban",mapId:seasonMaps[format][0]});
 assert.equal(seasonView(s,1).current?.ban,null);assert.equal(seasonView(s,1).current?.mapId,null);
 s=act(s,1,{action:"ban",mapId:seasonMaps[format][1]});
 const a=s.recruit!.signed.filter(h=>h.owner===0).slice(0,format).map(h=>h.id),b=s.recruit!.signed.filter(h=>h.owner===1).slice(0,format).map(h=>h.id);
 assert.throws(()=>act(s,0,{action:"lineup",starters:b,bench:[]}));
 s=act(s,0,{action:"lineup",starters:a,bench:[],builds:{0:{level:8}}});
 assert.equal(seasonView(s,1).current?.revealed,null);
 s=act(s,1,{action:"lineup",starters:b,bench:[]});
 assert.equal(s.current?.lineups[0]?.builds?.[0].level,1);
 const tiles=mapDef(s.current!.mapId!).tiles;
 const positions=(side:string)=>tiles.flatMap((t,k)=>t.spawn===side?[k]:[]).slice(0,format);
 s=act(s,0,{action:"deploy",positions:positions("blue")});
 assert.equal(seasonView(s,1).current?.deploy,null);
 assert.throws(()=>act(s,1,{action:"deploy",positions:positions("blue")}));
 s=act(s,1,{action:"deploy",positions:positions("red")});
 const battle=s.current!.battle!;assert.equal(battle.mode,format);
 assert.equal(battle.units.filter(u=>u.side===1&&u.id!==8&&u.pos>=0).length,format);
 assert.equal(battle.units.filter(u=>u.side===2&&u.id!==8&&u.pos>=0).length,format);
 const side=(battle.units[battle.order[0]].side-1) as 0|1;
 assert.throws(()=>act(s,(1-side) as 0|1,{action:"battle",command:"end",target:0,battleVersion:battle.version}));
 assert.throws(()=>act(s,side,{action:"battle",command:"end",target:0,battleVersion:-1}));
 assert.throws(()=>act(s,side,{action:"result",winner:side+1}));
 s=act(s,side,{action:"battle",command:"end",target:0,battleVersion:battle.version});assert.equal(s.current?.battle?.version,1);
});
test("duel: first defeated hero loses, no altar score, wolves excluded",()=>{
 const s=fresh("duel",[{starters:[0],bench:[]},{starters:[5],bench:[]}],{mode:1});
 const a=s.units[0],b=s.units[5];const tiles=mapDef("duel").tiles;
 a.pos=tiles.findIndex(t=>t.q===0&&t.r===0);b.pos=tiles.findIndex(t=>t.q===1&&t.r===0);a.ap=8;b.hp=1;s.order=[0,5];
 const n=play(s,1,"attack",b.pos);assert.equal(n.winner,1);assert.deepEqual(n.score,[0,0]);assert.throws(()=>play(n,1,"end",0));
 assert.equal(tiles.filter((_,k)=>onBoard("duel",k)).length,61);
});
test("regular season prizes, ten fixtures and archive, replay-safe settlement, next season retains assets",()=>{
 let s=filled();s.fixtures=schedule(rng);
 for(const f of s.fixtures){s=act(s,0,{action:"prepare"});settle(s,1,[12,0],[[0],[6]]);assert.throws(()=>settle(s,1,[12,0],[[0],[6]]));}
 assert.equal(s.points[0],54);assert.equal(s.wins[0],10);assert.equal(s.champion,1);assert.equal(s.recruit!.cash[0],500+2*30+4*50+4*70+100);assert.equal(s.fragments[0],10);assert.equal(s.cores[0],1);assert.equal(s.recruit!.signed[0].played,10);assert.equal(s.archive.length,1);
 const cash=s.recruit!.cash[0],draft=s.recruit!.draft[0];s=act(s,0,{action:"openSeason"});s=act(s,1,{action:"openSeason"});assert.equal(s.number,2);assert.equal(s.recruit!.cash[0],cash);assert.equal(s.recruit!.draft[0],draft+400);assert.deepEqual(s.points,[0,0]);
});
test("equal points and wins trigger unpaid 5v5 tiebreak; draw shares championship",()=>{
 let s=filled();s.fixtures=schedule(rng);
 for(let i=0;i<10;i++){s=act(s,0,{action:"prepare"});settle(s,0,[2,2],[[],[]]);}
 assert.equal(s.fixtures.length,11);assert.equal(s.fixtures[10].format,5);assert.equal(s.fixtures[10].extra,true);const cash=s.recruit!.cash[0];s=act(s,0,{action:"prepare"});settle(s,0,[2,2],[[],[]]);assert.equal(s.champion,0);assert.equal(s.recruit!.cash[0],cash+85);assert.equal(s.fragments[0],10);
});
test("5V5 still scores altar majority and reaches 12, no automatic hard limit",()=>{
 const s=fresh("arena5",[{starters:[0,1,2,3,4],bench:[]},{starters:[5,6,7,9,10],bench:[]}],{mode:5});
 const z=mapDef(s.mapId).tiles.flatMap((t,k)=>t.zone?[k]:[]);
 for(const [i,id] of [0,2,3].entries())s.units[id].pos=z[i];
 s.score=[11,0];s.round=100;s.order=[0];s.units[0].ap=8;
 const n=play(s,1,"end",0);assert.equal(n.winner,1);assert.deepEqual(n.score,[12,0]);
});
test("battle result alone credits a season fixture, client cannot submit result",()=>{
 let s=start(1);
 s=act(s,0,{action:"ban",mapId:"duel"});s=act(s,1,{action:"ban",mapId:"duel"});
 s=act(s,0,{action:"lineup",starters:[0],bench:[]});s=act(s,1,{action:"lineup",starters:[6],bench:[]});
 for(const side of [0,1] as const){const k=mapDef(s.current!.mapId!).tiles.findIndex(t=>t.spawn===(side===0?"blue":"red"));s=act(s,side,{action:"deploy",positions:[k]});}
 const battle=s.current!.battle!,tiles=mapDef(battle.mapId).tiles;
 battle.units[0].pos=tiles.findIndex(t=>t.q===0&&t.r===0);battle.units[6].pos=tiles.findIndex(t=>t.q===1&&t.r===0);battle.units[0].ap=8;battle.units[6].hp=1;battle.order=[0,6];
 s=act(s,0,{action:"battle",command:"attack",target:battle.units[6].pos,battleVersion:battle.version});
 assert.equal(s.fixtures[0].result,1);assert.equal(s.fixtures[0].reward?.[0],30);assert.equal(s.fragments[0],1);assert.equal(s.lastBattle?.winner,1);assert.equal(s.current,null);assert.throws(()=>act(s,0,{action:"battle",command:"attack",target:0,battleVersion:0}));
});
