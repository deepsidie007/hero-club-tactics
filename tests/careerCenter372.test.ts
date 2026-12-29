import test from "node:test";
import assert from "node:assert/strict";
import {initialSeason,type Season,type Fixture} from "../src/season.js";
import {createRecruit,initialBuild} from "../src/recruitment.js";
import {careerCenter372,summarizeCareer372} from "../src/careerCenter372.js";
import {careerCenterApi372} from "../src/careerCenterApi372.js";
const metric=(id:number,side:number,damage=25)=>({id,side,damage,taken:5,healing:4,received:0,kills:1,deaths:0,altarRounds:2,scoringRounds:1,acted:3});
const fixture=(id:number,extra=false):Fixture=>({id,format:3,extra,result:1,score:[12,8],participants:[[0,1,2,8,3,3],[6,7,9]],starters:[[0,1,2],[6,7,9]],reward:[50,35],report:{fromRevision:0,round:4,actions:10,heroes:[metric(0,1,35),metric(1,1,35),metric(2,1),metric(3,1),metric(8,1,1000),metric(6,2,900)]}});
function seed(){
 const s=initialSeason();s.recruit=createRecruit(12,5,7,0,100);s.recruit.signed=[0,1,2,6,7,9].map((id,i)=>({id,owner:i<3?0:1,price:30,played:1,build:initialBuild(id),history:[{side:i<3?0:1,at:1,price:30}]}));
 s.fixtures=[fixture(1),fixture(2,true),{id:3,format:5,extra:false}];s.points=[5,0];s.wins=[1,0];s.ledger=[{season:1,side:0,fixture:1,reason:"比赛奖励",amount:50},{season:1,side:1,fixture:1,reason:"比赛奖励",amount:35}];return s;
}
test("deduplicates archive/current and participants, excludes summon, enemy and unsettled data; separates extras",()=>{
 const s=seed();s.archive=[{number:1,fixtures:structuredClone(s.fixtures),points:[5,0],wins:[1,0],champion:1,cash:[0,0],draft:[0,0],recruit:structuredClone(s.recruit!)}];s.archive.push(structuredClone(s.archive[0]));
 const before=JSON.stringify(s),d=careerCenter372(s,0,"trial",false),v=summarizeCareer372(d,null,null);
 assert.equal(v.regular,1);assert.equal(v.extra,1);assert.equal(v.heroStats.length,4);assert.deepEqual(v.leaders.damage,{ids:[0,1],value:35});assert.equal(v.heroStats.find(h=>h.id===3)?.substitutes,1);
 assert.equal(v.heroStats.find(h=>h.id===3)?.extra,1);assert.equal(d.seasons[0].income[0].amount,50);assert.equal(d.current.length,3);
 assert.equal(d.current.some(h=>h.id===6),false);assert.equal(JSON.stringify(s),before);
 assert.equal(summarizeCareer372(d,2,null).regular,0);assert.equal(summarizeCareer372(d,1,1).regular,0);
});
test("legacy missing and partial reports are unknown; leader suppressed rather than fabricated",()=>{
 const s=seed();const p=fixture(4);p.report!.fromRevision=3;delete p.starters;s.fixtures.push(p);
 const d=careerCenter372(s,0,"trial",false),v=summarizeCareer372(d,null,null),h=v.heroStats.find(x=>x.id===0)!;
 assert.equal(h.matches,2);assert.equal(h.reported,1);assert.equal(h.metric.damage,35);assert.equal(h.unknownRole,1);assert.equal(v.leaders.damage,null);assert.equal(v.leaders.wins?.value,2);
 delete p.participants;assert.equal(summarizeCareer372(careerCenter372(s,0,"trial",false),null,null).leaders.wins,null);
});
test("mode separation, own actual upgrades and XP only in permanent; former heroes retain appearances without new owner private data",()=>{
 const s=seed();s.recruit!.signed[0].owner=1;s.fixtures[0].xpAwards=[{hero:0,side:0,amount:20},{hero:1,side:0,amount:20}];
 const p=careerCenter372(s,0,"permanent",false),t=careerCenter372(s,0,"trial",false);
 assert.equal(p.formalLocked,true);assert.equal(p.current.some(h=>h.id===0),false);assert.ok(p.current[0].growth);assert.equal(t.current[0].growth,undefined);
 assert.equal(p.matches[0].appearances[0].xp,20);assert.equal(t.matches[0].appearances[0].xp,null);
 assert.ok(summarizeCareer372(p,null,null).heroStats.some(h=>h.id===0&&h.matches===1));
 assert.equal(careerCenter372(null,0,"permanent",false).matches.length,0);
});
test("1v1 non-altar metrics and no altar award",()=>{
 const s=seed();s.fixtures=[{...fixture(1),format:1,participants:[[0],[6]],starters:[[0],[6]]}];
 const v=summarizeCareer372(careerCenter372(s,0,"trial",false),null,1);
 assert.equal(v.heroStats[0].metric.altarRounds,0);assert.equal(v.heroStats[0].altarMatches,0);assert.equal(v.leaders.altarRounds,null);
});
test("read-only API validates auth, world, mode and membership; selects exactly requested mode",async()=>{
 const calls:any[]=[];const db={query:async(sql:string,args:any[])=>{calls.push([sql,args]);return {rows:args[1]==="member"?[{slot:1,club:"Blue",world:"W",state:seed(),clubs:[]}]:[]}}};
 const handler=careerCenterApi372(db as any,async(q:any)=>q.user);
 const call=async(user:any,mode:string,id="00000000-0000-4000-8000-000000000001")=>{let status=200,body:any;const r:any={status(n:number){status=n;return r},json(v:any){body=v;return r}};await handler({user,params:{id},query:{mode}} as any,r);return {status,body}};
 assert.equal((await call(null,"trial")).status,401);assert.equal((await call({id:"member"},"bad")).status,400);assert.equal((await call({id:"other"},"trial")).status,404);
 const x=await call({id:"member"},"permanent");assert.equal(x.status,200);assert.equal(x.body.mode,"permanent");assert.match(calls.at(-1)[0],/formal_seasons_315/);assert.ok(calls.every(([sql])=>sql.trim().startsWith("SELECT")));assert.match(calls[0][0],/c.user_id=\$2.*w.deleted_at IS NULL/);
});
