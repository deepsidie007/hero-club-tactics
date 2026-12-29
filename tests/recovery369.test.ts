import test from "node:test";
import assert from "node:assert/strict";
import {matchesLifecycle} from "../src/worldDeletion335.js";
import {newEconomyPending369,readEconomyPending369,reconcileEconomy369} from "../src/economyPending369.js";
import {BattleConnection,HttpError} from "../src/battleSync356.js";
const id="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
test("lifecycle revision rejects stale delete and legacy clients after restore",()=>{
 assert.equal(matchesLifecycle(undefined,0),true);assert.equal(matchesLifecycle(0,0),true);
 for(const candidate of [undefined,0,1,"2",null])assert.equal(matchesLifecycle(candidate,2),false);
 assert.equal(matchesLifecycle(2,2),true);
});
test("uncertain economic transaction survives reload with exactly same request ID and body",async()=>{
 const body={action:"upgrade",id,extra:{x:1}},p=newEconomyPending369(body,"强化成功",id);
 body.extra.x=2;const seen:any[]=[];let balance=10000;
 const api=async(_path:string,b:object)=>{seen.push(structuredClone(b));if(seen.length===1){balance-=1250;throw new TypeError("lost response")}return {balance,items:[],ledger:[],club:"one"}};
 assert.equal((await reconcileEconomy369(api,"econ",p)).status,"uncertain");
 const restored=readEconomyPending369(JSON.stringify(p))!;
 assert.equal((await reconcileEconomy369(api,"econ",restored)).status,"confirmed");
 assert.deepEqual(seen[0],seen[1]);assert.equal(balance,8750);assert.equal((seen[1] as any).extra.x,1);
});
test("malformed response and auth errors preserve pending, explicit rejection clears only when definite",async()=>{
 const p=newEconomyPending369({action:"buy"},"购买成功",id);
 for(const value of [null,{}, {balance:0,items:[],ledger:[]}])assert.equal((await reconcileEconomy369(async()=>value,"econ",p)).status,"uncertain");
 for(const code of [401,403,500,503])assert.equal((await reconcileEconomy369(async()=>{throw new HttpError(code,"failure")},"econ",p)).status,"uncertain");
 for(const code of [400,404,409,413,422])assert.equal((await reconcileEconomy369(async()=>{throw new HttpError(code,"failure")},"econ",p)).status,"rejected");
 assert.equal(readEconomyPending369("{"),null);assert.equal(readEconomyPending369(JSON.stringify({body:{action:"buy",requestId:"bad"},label:"x"})),null);
});
test("confirmed battle response while offline is kept but does not report connection healthy",async()=>{
 const scope={seasonNumber:1,fixtureId:2};let online=true,last:any,pending:any,release:(x:any)=>void=()=>{};
 const c=new BattleConnection(async(_p,b)=>b?new Promise(r=>release=r):({...scope,version:3,units:[]}),"battle",scope,{read:()=>null,write:p=>pending=p},s=>last=s,()=>online);
 await c.poll();const flight=c.submit({action:"end"},id,3);online=false;c.disconnected();release({...scope,version:4,units:[]});await flight;
 assert.equal(pending,null);assert.equal(last.snapshot.version,4);assert.equal(last.link,"offline");assert.equal(last.busy,true);
});
