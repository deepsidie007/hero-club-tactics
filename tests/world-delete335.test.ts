import test from "node:test";
import assert from "node:assert/strict";
import {deleteWorldApi,deletionDecision} from "../src/worldDeletion335.js";
import {eventGlows,ambientGlows} from "../src/gpuEffects335.js";
const id="12345678-1234-1234-1234-123456789012";
function fixture(members:string[]){
 let archived=false,votes=new Set<string>(),queries:string[]=[];
 const db={connect:async()=>({query:async(sql:string,args:any[]=[])=>{
  queries.push(sql);let rows:any[]=[];
  if(sql.startsWith("SELECT id,name,deleted_at"))rows=[{id,name:"测试世界",deleted_at:archived?new Date():null}];
  else if(sql.startsWith("SELECT user_id FROM clubs"))rows=members.map(user_id=>({user_id}));
  else if(sql.startsWith("INSERT INTO world_delete_votes"))votes.add(args[1]);
  else if(sql.startsWith("SELECT count(*)"))rows=[{n:votes.size}];
  else if(sql.startsWith("UPDATE worlds SET deleted_at"))archived=true;
  else if(sql.startsWith("DELETE FROM world_delete_votes")){if(args.length===2)votes.delete(args[1]);else votes.clear();}
  return {rows};
 },release(){}})} as any;
 async function action(user:string|null,body:any){
  let status=200,data:any;const req={params:{id},body} as any,res={status(x:number){status=x;return this},json(v:any){data=v;return this}} as any;
  await deleteWorldApi(db,async()=>user?{id:user}:null)(req,res);return {status,data};
 }
 return {action,get archived(){return archived},queries};
}
test("single-world deletion needs member and exact name with current membership",async()=>{
 const f=fixture(["a"]);assert.equal((await f.action(null,{})).status,401);
 assert.equal((await f.action("outside",{action:"confirm",name:"测试世界",players:1})).status,404);
 assert.equal((await f.action("a",{action:"confirm",name:"wrong",players:1})).status,409);
 assert.equal((await f.action("a",{action:"confirm",name:"测试世界",players:2})).status,409);
 assert.equal(f.archived,false);
 assert.equal((await f.action("a",{action:"confirm",name:"测试世界",players:1})).data.status,"deleted");
 assert.equal(f.archived,true);assert.ok(f.queries.some(q=>q.includes("FOR UPDATE")));
 assert.ok(f.queries.filter(q=>q.startsWith("DELETE")).every(q=>q.includes("world_delete_votes_335")));
});
test("shared world needs two distinct confirmations, can withdraw first",async()=>{
 const f=fixture(["a","b"]),body={action:"confirm",name:"测试世界",players:2};
 assert.equal((await f.action("a",body)).data.status,"pending");assert.equal((await f.action("a",body)).data.status,"pending");
 assert.equal((await f.action("a",{action:"cancel"})).data.status,"cancelled");
 assert.equal((await f.action("b",body)).data.status,"pending");assert.equal(f.archived,false);
 assert.equal((await f.action("a",body)).data.status,"deleted");assert.equal(f.archived,true);
 assert.equal(deletionDecision(2,1),"pending");
});
test("GPU visible event effects never preempt impact, compact reduces particles",()=>{
 const e={kind:"strike",revision:1,sequence:0,round:1,actor:11,critical:true} as const,p={x:2,y:3};
 assert.equal(eventGlows(e,p,p,10,false,false).length,0);
 const full=eventGlows(e,p,p,100,true,false),compact=eventGlows(e,p,p,100,true,true);
 assert.ok(full.length>compact.length);assert.equal(eventGlows(e,p,p,700,true,false).length,0);
 assert.ok(ambientGlows([{...p,terrain:"深水"}],10,false).length);
});
