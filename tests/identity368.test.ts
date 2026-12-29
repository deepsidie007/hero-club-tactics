import test from "node:test";
import assert from "node:assert/strict";
import {defaultIdentity368,identityLook,honorSummary,editIdentity368} from "../src/identity368.js";
import {identityApi368,identitySchema368} from "../src/identityApi368.js";
import {initialSeason,type Fixture} from "../src/season.js";
const base=():Fixture=>({id:1,format:3,extra:false,result:1,participants:[[0,2,8],[5,6]],report:{fromRevision:0,round:5,actions:18,heroes:[{id:0,side:1,damage:15,taken:3,healing:0,received:0,kills:1,deaths:0,altarRounds:2,scoringRounds:1,acted:3},{id:5,side:2,damage:99,taken:0,healing:2,received:0,kills:1,deaths:0,altarRounds:2,scoringRounds:0,acted:3}]}});
function historical(){
 const season=initialSeason();season.number=2;season.fixtures=[base(),{...base(),id:2,result:0,extra:true,participants:[[0],[5]],report:undefined},{...base(),id:3,result:undefined}];
 const f=base();season.archive=[{number:1,fixtures:[f,{...f,id:2,participants:[[5],[0]],report:undefined}],champion:1,points:[10,2],wins:[2,0],cash:[0,0],draft:[0,0],recruit:null as any}];season.archive.push(structuredClone(season.archive[0]));
 return season;
}
test("honors derive from completed actual appearances, exclude wolf and dedup archives; ownership follows historical side",()=>{
 const s=historical(),before=JSON.stringify(s),h=honorSummary(s,0);
 assert.deepEqual(h.totals,{matches:3,wins:3,draws:0,losses:0,extra:1,reportMatches:2});
 assert.equal(h.trophies.length,1);assert.equal(h.trophies[0].honor,"champion");assert.equal(h.heroes.find(x=>x.id===0)?.matches,2);assert.equal(h.heroes.find(x=>x.id===0)?.extra,1);
 assert.deepEqual(h.heroes.find(x=>x.id===5)?.titles,[1]);assert.ok(!h.heroes.some(x=>x.id===8));assert.equal(h.records[0].value,15);assert.equal(h.records[0].holders.length,2);
 assert.equal(honorSummary(s,1).trophies[0].honor,"runnerUp");assert.equal(honorSummary(s,1).records[0].value,99);assert.equal(JSON.stringify(s),before);
});
test("old/partial report not invented; final archive current season not counted twice",()=>{
 const s=historical();s.number=1;s.fixtures=s.archive[0].fixtures;s.fixtures[0].report!.fromRevision=3;const h=honorSummary(s,0);
 assert.equal(h.totals.matches,2);assert.equal(h.totals.reportMatches,0);assert.equal(h.records[0].holders.length,0);assert.equal(h.trophies.length,1);
});
test("strict appearance based numbers scoped to mode and editable, stale/invalid input rejected",()=>{
 const initial=defaultIdentity368(),h=honorSummary(historical(),0),history={trial:h,formal:null};
 let x=editIdentity368(initial,"旧名",{version:0,action:"identity",name:" 新队名 ",theme:"jade",emblem:"weapon"},history);
 assert.equal(x.name,"新队名");assert.equal(x.state.version,1);assert.equal(initial.version,0);assert.equal(x.state.theme,"jade");assert.deepEqual(identityLook({theme:"__proto__",emblem:"https://bad"}),{theme:"default",emblem:"default"});
 const edit=(body:any)=>editIdentity368(x.state,x.name,{version:x.state.version,action:"number",mode:"trial",...body},history);
 x=edit({hero:0,number:7});assert.equal(x.state.numbers.trial[0],7);
 assert.throws(()=>edit({hero:2,number:7}),/号码已被/);assert.throws(()=>edit({hero:12,number:12}),/暂无/);assert.throws(()=>edit({hero:8,number:8}));assert.throws(()=>edit({mode:"formal",hero:0,number:2}));assert.throws(()=>edit({hero:0,number:100}));assert.throws(()=>edit({hero:0,number:"7"}));assert.throws(()=>edit({hero:0,number:9,version:0}),/版本/);
 x=edit({hero:0,number:null});assert.equal(x.state.numbers.trial[0],undefined);
 assert.throws(()=>editIdentity368(initial,"旧",{version:0,action:"identity",name:"\u0000",theme:"default",emblem:"default"},history));
 const both={trial:h,formal:h},a=editIdentity368(initial,"旧",{version:0,action:"number",mode:"trial",hero:0,number:1},both);const b=editIdentity368(a.state,a.name,{version:1,action:"number",mode:"formal",hero:2,number:1},both);assert.equal(b.state.numbers.formal[2],1);assert.equal(b.state.numbers.trial[0],1);
});
test("identity API read-only membership, scoped versioned writes, formal locked, no wallet manipulation",async()=>{
 const world="12345678-1234-1234-1234-123456789012",calls:{sql:string,args:any[]}[]=[];let state:any;let name="旧队名",member=true,alive=true;const s=historical();const c={query:async(sql:string,args:any[]=[])=>{calls.push({sql,args});if(sql.startsWith("SELECT id FROM worlds"))return {rows:alive?[{id:world}]:[]};if(sql.startsWith("SELECT id,slot,name FROM clubs"))return {rows:member?[{id:"my",slot:1,name}]:[]};if(sql.startsWith("SELECT t.state AS trial"))return {rows:[{trial:s,formal:s}]};if(sql==="SELECT state FROM club_identity_368 WHERE club_id=$1")return {rows:state?[{state}]:[]};if(sql.startsWith("UPDATE clubs")){assert.equal(args[0],"my");name=args[1];return {rows:[]};}if(sql.startsWith("INSERT INTO club_identity_368")){assert.equal(args[0],"my");state=JSON.parse(args[1]);return {rows:[]};}if(sql.startsWith("SELECT c.id,c.name,c.slot"))return {rows:[{id:"my",slot:1,name,state},{id:"opponent",slot:2,name:"对方",state:{theme:"gold",emblem:"trophy",numbers:{trial:{5:88}}}}]};return {rows:[]};},release(){}};const db={connect:async()=>c} as any;
 let status=200,result:any;const res={status(n:number){status=n;return this;},json(x:any){result=x;return this;}} as any;
 const req=(body?:object)=>({params:{id:world},method:body?"POST":"GET",body}) as any;
 await identityApi368(db,async()=>null,()=>false)(req(),res);assert.equal(status,401);assert.equal(calls.length,0);
 const fn=identityApi368(db,async()=>({id:"manager"}),()=>false);status=200;
 await fn(req(),res);assert.equal(result.honors.formal,null);assert.equal(result.version,0);assert.deepEqual(result.clubs[1],{slot:2,name:"对方",identity:{theme:"gold",emblem:"trophy"}});assert.ok(calls.every(({sql})=>/^(SELECT|BEGIN|COMMIT)/.test(sql)));
 calls.length=0;await fn(req({action:"identity",version:0,name:"新队名",theme:"jade",emblem:"weapon",clubId:"opponent"}),res);assert.equal(result.name,"新队名");assert.equal(result.version,1);
 assert.equal(calls.filter(c=>c.sql.startsWith("UPDATE")).length,1);assert.ok(!calls.some(c=>/UPDATE wallets|UPDATE season_|DELETE FROM/.test(c.sql)));
 status=200;await fn(req({action:"number",version:0,hero:0,number:1,mode:"trial"}),res);assert.equal(status,422);
 calls.length=0;member=false;status=200;await fn(req({action:"identity",version:1,name:"无权",theme:"jade",emblem:"weapon"}),res);assert.equal(status,404);assert.ok(!calls.some(c=>c.sql.startsWith("UPDATE")||c.sql.startsWith("INSERT")));
 member=true;alive=false;status=200;await fn(req(),res);assert.equal(status,404);
 assert.match(identitySchema368,/club_id uuid PRIMARY KEY REFERENCES clubs\(id\)/);
});
