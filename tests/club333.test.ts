import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {facilities,facilityPosition,parseScenarioMoney,summarizePlan,levelOf} from "../src/clubFacilities.js";
import {clubOverview,clubOverviewApi} from "../src/clubOverview.js";
import {initialSeason} from "../src/season.js";
import {createRecruit,initialBuild} from "../src/recruitment.js";
test("24 unique facility tiles at four preview levels",()=>{
 const buf=readFileSync("public/art/v333/facilities.png");assert.equal(buf.readUInt32BE(16),640);assert.equal(buf.readUInt32BE(20),672);
 assert.equal(new Set(facilities.flatMap(f=>([1,2,3,4] as const).map(l=>JSON.stringify(facilityPosition(f.id,l))))).size,24);
 assert.equal(levelOf(5),4);assert.equal(levelOf(-2),1);
});
test("budget scenario never treats unknown prices as known",()=>{
 for(const x of ["","-2","3.001","1e6","Infinity","100000001"])assert.equal(parseScenarioMoney(x),null);
 assert.equal(parseScenarioMoney(" 120.25 "),12025);assert.equal(parseScenarioMoney("0"),0);
 let s=summarizePlan({hall:{level:3,cost:12000,perMatch:2000}},47000);
 assert.equal(s.remaining,35000);assert.equal(s.net,8000);
 s=summarizePlan({hall:{level:3,cost:12000,perMatch:2000},forge:{level:2,cost:null,perMatch:null}},47000);
 assert.equal(s.remaining,null);assert.equal(s.net,null);assert.equal(s.knownCost,12000);
 assert.equal(summarizePlan({hall:{level:1,cost:1000,perMatch:100}},47000).count,0);
});
const season=initialSeason();season.recruit=createRecruit(12,5,7,0,0);
 season.recruit.signed=[{id:0,owner:0,price:30,build:initialBuild(0),played:0,history:[]},{id:1,owner:1,price:50,build:initialBuild(1),played:0,history:[]}];
 season.points=[3,0];season.fixtures=[{id:1,format:3,extra:false,result:1}];
 const row={name:"世界",club:"甲",slot:1,players:2,operating:"500.00",draft:600,frozen:"3000",items:2,listed:1,fragments:4,cores:1,trial:season,official:season};
test("overview filters private signed heroes and never exposes official data while locked",()=>{
 const before=JSON.stringify(row),actual=clubOverview(row,false);
 assert.deepEqual(actual.trial.heroes,[{id:0,level:1}]);assert.equal(actual.wallet.available,47000);assert.equal(actual.formal,null);assert.equal(actual.trial.completed,1);
 assert.deepEqual(clubOverview({...row,slot:2},false).trial.heroes,[{id:1,level:1}]);assert.equal(JSON.stringify(row),before);
 assert.equal(clubOverview({...row,trial:null},false).trial.exists,false);
});
test("overview GET protects membership and only selects, never writes or initializes",async()=>{
 const queries:any[]=[];let status=200,body:any;let rows:any[]=[row];
 const db={query:async(sql:string,args:any[])=>{queries.push([sql,args]);return {rows}}} as any;
 const res={status(n:number){status=n;return this},json(data:any){body=data;return this}} as any;
 const req={params:{id:"12345678-1234-1234-1234-123456789012"}} as any;
 await clubOverviewApi(db,async()=>null)(req,res);assert.equal(status,401);assert.equal(queries.length,0);
 status=200;await clubOverviewApi(db,async()=>({id:"viewer"}))(req,res);
 assert.equal(status,200);assert.equal(body.wallet.balance,50000);assert.equal(queries.length,1);assert.match(queries[0][0],/^SELECT/);assert.match(queries[0][0],/c.user_id=\$2/);assert.deepEqual(queries[0][1],[req.params.id,"viewer"]);
 rows=[];await clubOverviewApi(db,async()=>({id:"outsider"}))(req,res);assert.equal(status,404);
});
