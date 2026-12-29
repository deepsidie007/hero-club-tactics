import test from "node:test";
import assert from "node:assert/strict";
import {seasonJourney370} from "../src/seasonJourney370.js";
import {initialSeason,applySeason,settle,type Season} from "../src/season.js";
import {createRecruit,initialBuild,recruitPool} from "../src/recruitment.js";
const rng=(n:number)=>n-1;
function managed():Season{
 const s=initialSeason();s.recruit=createRecruit(12,5,7,0,100);s.recruit.phase="management";
 s.recruit.signed=recruitPool(12).map((id,i)=>({id,owner:i<6?0:1,price:30,build:initialBuild(id),played:0,history:[]}));return s;
}
test("journey starts with missing opponent or mutual confirmation, never initializes state",()=>{
 assert.equal(seasonJourney370(null,0,1,"trial",false).next.target,null);
 assert.equal(seasonJourney370(null,0,2,"trial",false).next.title,"确认开始选秀");
 let s=applySeason(initialSeason(),0,{action:"joinTrial"},100,rng);
 assert.match(seasonJourney370(s,0,2,"trial",false).next.title,/等待/);
 s=applySeason(s,1,{action:"joinTrial"},100,rng);
 const before=JSON.stringify(s);
 const a=seasonJourney370(s,0,2,"trial",false),b=seasonJourney370(s,1,2,"trial",false);assert.equal(a.signed,0);assert.equal(a.deadline,s.recruit!.deadline);assert.notEqual(a.next.title,b.next.title);assert.equal(JSON.stringify(s),before);
});
test("journey recognizes auction own action vs waiting and open-season consent",()=>{
 let s=initialSeason();s.recruit=createRecruit(12,5,7,0,0);
 s.recruit.auction={hero:0,leader:1,high:30,passed:[],deadline:1000};
 assert.match(seasonJourney370(s,0,2,"trial",false).next.title,/处理/);
 assert.match(seasonJourney370(s,1,2,"trial",false).next.title,/等待/);
 s=managed();assert.equal(seasonJourney370(s,0,2,"trial",false).next.title,"确认开启赛季");
 s=applySeason(s,0,{action:"openSeason"},100,rng);assert.match(seasonJourney370(s,0,2,"trial",false).next.title,/等待/);
 s=applySeason(s,1,{action:"openSeason"},100,rng);assert.equal(seasonJourney370(s,0,2,"trial",false).fixtures.length,10);
 assert.match(seasonJourney370(s,0,2,"trial",false).next.title,/下一场/);
});
test("current phase only reveals own readiness and sanitized fixture, not secret maps or rosters",()=>{
 let s=managed();for(const side of [0,1] as const)s=applySeason(s,side,{action:"openSeason"},100,rng);
 s=applySeason(s,0,{action:"prepare"},100,rng);s.current!.bans[1]="grove";
 const a=seasonJourney370(s,0,2,"trial",false),b=seasonJourney370(s,1,2,"trial",false);
 assert.equal(a.next.title,"秘密禁图");assert.match(b.next.title,/等待对手/);assert.ok(a.fixtures[0].active);
 const serialized=JSON.stringify(a);assert.ok(!serialized.includes("grove"));assert.ok(!serialized.includes("lineup"));
});
test("10 matches and optional tiebreak are counted separately, champion=0 is finished",()=>{
 let s=managed();for(const side of [0,1] as const)s=applySeason(s,side,{action:"openSeason"},100,rng);
 for(let i=0;i<10;i++){s=applySeason(s,0,{action:"prepare"},100,rng);settle(s,0,[0,0],[[],[]]);}
 let j=seasonJourney370(s,0,2,"trial",false);assert.equal(j.completed,10);assert.equal(j.champion,null);assert.equal(j.fixtures.length,11);assert.match(j.next.title,/加赛/);assert.equal(j.steps[4].status,"current");
 s=applySeason(s,0,{action:"prepare"},100,rng);settle(s,0,[0,0],[[],[]]);j=seasonJourney370(s,0,2,"trial",false);assert.equal(j.champion,0);assert.equal(j.completed,10);assert.equal(j.steps[4].status,"done");assert.match(j.next.title,/归档/);
});
test("locked permanent mode never exposes formal schedule, points or champion, but own hero management remains",()=>{
 const s=managed();s.number=7;s.points=[55,99];s.fixtures=[{id:1,format:5,extra:false,result:1}];s.champion=1;
 const j=seasonJourney370(s,0,2,"permanent",false);assert.equal(j.formalLocked,true);assert.equal(j.next.target,"permanent");assert.equal(j.owned,6);assert.equal(j.signed,12);assert.equal(j.completed,null);assert.equal(j.points,null);assert.equal(j.champion,null);assert.deepEqual(j.fixtures,[]);assert.equal(j.steps[3].status,"locked");
 const official=seasonJourney370(s,0,2,"permanent",true);assert.equal(official.number,7);assert.equal(official.completed,1);assert.equal(official.points,55);assert.equal(official.next.target,"formal");
});
