import test from "node:test";
import assert from "node:assert/strict";
import {facilityTrialSnapshot,facilityUpgrade,facilityIds,nextFacilityCost} from "../src/facilityTrial344.js";
import {facilityTrialApi,facilityTrialSchema} from "../src/facilityTrialApi344.js";
import {readFileSync} from "node:fs";
test("six isolated facility levels, confirmed sequential costs, no unconfirmed benefits",()=>{
 const start=facilityTrialSnapshot();assert.equal(start.balance,500);assert.deepEqual(Object.values(start.levels),[1,1,1,1,1,1]);assert.equal(facilityIds.length,6);
 assert.deepEqual([1,2,3,4].map(l=>nextFacilityCost(l as any)),[50,100,200,null]);
 assert.deepEqual(facilityUpgrade(start,"hall",1),{ok:true,from:1,to:2,cost:50,balance:450});
 const second=facilityTrialSnapshot({hall:2});assert.equal(second.balance,450);assert.equal(facilityUpgrade(second,"hall",1).ok,false);
 const third=facilityTrialSnapshot({hall:3});assert.equal(third.balance,350);assert.equal(facilityUpgrade(third,"hall",3).ok,true);
 const max=facilityTrialSnapshot({hall:4,training:3});assert.equal(max.balance,0);assert.equal(facilityUpgrade(max,"hall",4).ok,false);assert.equal(facilityUpgrade(max,"forge",1).ok,false);assert.equal(facilityUpgrade(start,"bad",1).ok,false);assert.equal(facilityUpgrade(start,"hall",4).ok,false);assert.equal(start.balance,500);
});
test("new art atlas and additive schema have isolated assets",()=>{
 const buf=readFileSync("public/art/v344/facilities.webp");assert.equal(buf.toString("ascii",8,12),"WEBP");
 assert.match(facilityTrialSchema,/PRIMARY KEY\(club_id,request_id\)/);assert.match(facilityTrialSchema,/UNIQUE\(club_id,facility,from_level\)/);
});
test("API checks access and persists once, rejects duplicate request mismatches, stale levels and unauthorized club",async()=>{
 let levels:any={},history:any[]=[], requests:any={},queries:string[]=[],status=200,body:any,member=true,login=true,released=0;
 const query=async(sql:string,args:any[]=[])=>{
  queries.push(sql);
  if(sql.startsWith("SELECT id FROM worlds"))return {rows:[{id:"w"}]};
  if(sql.startsWith("SELECT c.id"))return {rows:member?[{id:"c",facility_levels:{...levels},facility_history:[...history]}]:[]};
  if(sql.startsWith("SELECT facility,from_level"))return {rows:requests[args[1]]?[requests[args[1]]]:[]};
  if(sql.startsWith("INSERT INTO facility_test_levels"))levels[args[1]]=args[2];
  if(sql.startsWith("INSERT INTO facility_test_upgrades")){requests[args[1]]={facility:args[2],from_level:args[3]};history.unshift({facility:args[2],from:args[3],to:args[3]+1,cost:args[4],at:"now"})}
  return {rows:[]};
 };
 const db:any={query,connect:async()=>({query,release:()=>released++})};
 const api=facilityTrialApi(db,async()=>login?{id:"u"}:null);
 const res:any={status(n:number){status=n;return this},json(x:any){body=x;return this}};
 const id="12345678-1234-1234-1234-123456789012",requestId="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
 const call=async(method:string,patch:any={})=>{status=200;await api({method,params:{id},body:{action:"upgrade",facility:"hall",expectedLevel:1,requestId,...patch}} as any,res);return status};
 login=false;assert.equal(await call("GET"),401);assert.equal(queries.length,0);login=true;
 assert.equal(await call("GET"),200);assert.equal(body.balance,500);
 assert.equal(await call("POST"),200);assert.equal(body.balance,450);assert.equal(body.levels.hall,2);
 assert.equal(await call("POST"),200);assert.equal(body.balance,450);assert.equal(history.length,1);
 assert.equal(await call("POST",{facility:"forge"}),409);
 assert.equal(await call("POST",{requestId:id}),409);assert.equal(history.length,1);
 member=false;assert.equal(await call("GET"),404);assert.equal(await call("POST",{requestId:id}),404);
 assert.equal(released,5);assert.equal(queries.filter(q=>q.startsWith("INSERT")).length,2);assert.ok(queries.every(q=>!/(UPDATE clubs|INSERT INTO wallets|UPDATE wallets|UPDATE seasons)/i.test(q)));
});
