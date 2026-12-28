import test from "node:test";
import assert from "node:assert/strict";
import {templates} from "../src/equipment.js";
import {circulation,circulationPrice,uniqueRotation,uniqueAuctionChoice,uniqueSnapshot,itemRule,sellValue,upgradeCost,type UniqueItem} from "../src/economy.js";
import {economySchema} from "../src/economySchema.js";
const name="钢铁头盔",owned=(name:string,owner:string,id=name):UniqueItem=>({id,name,state:"owned",owner_id:owner});
test("all 72 distinct names block new purchases and forging regardless of quality, reserve auction names",()=>{
 assert.equal(new Set(templates.map(t=>t[1])).size,72);
 for(const t of templates){const n=t[1];assert.ok(circulation(n,[],[]).unissued);assert.equal(circulation(n,[owned(n,"a")],[]).available,false);assert.equal(circulation(n,[],[{id:"a",name:n}]).unissued,false);assert.equal(circulation(n,[{id:"x",name:n,state:"destroyed"}],[]).unissued,true);}
});
test("legacy copies are preserved, no fresh issuance; returned gear recirculates only when not owned or auctioned",()=>{
 const old=owned(name,"a","a"),second=owned(name,"b","b"),returned={...second,state:"system",owner_id:null,unlocked:3,upgrade_paid:7500,mod:"def"};
 const c=circulation(name,[old,second],[]);assert.equal(c.live.length,2);assert.equal(c.unissued,false);assert.equal(c.available,false);
 assert.equal(circulation(name,[old,returned],[]).available,false);
 const result=circulation(name,[{...old,state:"destroyed"},returned],[]);assert.equal(result.available,true);assert.equal(result.unissued,false);assert.equal(result.recycled?.id,"b");assert.equal(result.recycled?.unlocked,3);
 assert.equal(circulation(name,[returned],[{name,id:"offer",item_id:"b"}]).available,false);
 const snap=uniqueSnapshot("world","a",[old,second],[]).find(v=>v.name===name)!;assert.deepEqual([snap.mine,snap.other,snap.legacy,snap.live],[1,1,true,2]);
});
test("recycled sale price protects against a repeat buy and sell profit, includes paid strengthening",()=>{
 for(const t of templates){const r=itemRule(t[1]),paid=[1,2,3].reduce((a,n)=>a+upgradeCost(r.price,n),0);const recovery={id:"x",name:r.name,state:"system",upgrade_paid:paid,unlocked:3,mod:"def"};assert.equal(circulationPrice(r.name,recovery),r.price+paid+r.price/2);assert.ok(circulationPrice(r.name,recovery)>sellValue(r.price,paid));}
});
test("stock backfills unavailable names but never creates duplicate offers; exhaustion is valid",()=>{
 const items=templates.filter(t=>t[2]==="精工").map(t=>owned(t[1],"a"));
 const choices=uniqueRotation("world",1,"精工",items.slice(0,-2),[]);assert.equal(choices.length,2);assert.ok(choices.every(n=>!items.slice(0,-2).some(i=>i.name===n)));
 assert.deepEqual(uniqueRotation("world",1,"精工",items,[]),[]);
 assert.equal(uniqueAuctionChoice("world",1,["精工"],[],items,[]),null);
 const available=items.at(-1)!;const returned={...available,state:"system",owner_id:null,upgrade_paid:100};const choice=uniqueAuctionChoice("world",1,["精工"],[],[...items.slice(0,-1),returned],[]);assert.equal(choice?.item?.id,returned.id);
});
test("new database guard is additive and does not enforce an incompatible global unique index on legacy owned copies",()=>{
 assert.match(economySchema,/CREATE TRIGGER economy_unique_issue350/);assert.match(economySchema,/OLD.state<>'destroyed' THEN RETURN NEW/);assert.match(economySchema,/FOR UPDATE/);assert.match(economySchema,/state<>'destroyed' AND id<>NEW.id/);assert.doesNotMatch(economySchema,/DELETE FROM economy_items/);
});
import {mutate} from "../src/economyApi.js";
const ctx={world:"w",club:"a",clubs:[{id:"a",name:"A",slot:1},{id:"b",name:"B",slot:2}],period:1};
function mock(items:UniqueItem[],auctions:any[]=[]){
 const calls:{sql:string,args:any[]}[]=[];
 return {calls,c:{query:async(sql:string,args:any[]=[])=>{calls.push({sql,args});if(sql.startsWith("SELECT id,name,state"))return {rows:items};if(sql.startsWith("SELECT id,name,item_id"))return {rows:auctions};if(sql.startsWith("SELECT operating"))return {rows:[{operating:"500.00"}]};if(sql.startsWith("SELECT COALESCE(sum(high)"))return {rows:[{total:0}]};return {rows:[],rowCount:1};}} as any};
}
test("authority rejects duplicate store/forge before stock or wallet updates, including reserved auctions",async()=>{
 for(const [name,action] of [["钢铁头盔","buy"],["破甲战斧","buy"],["破甲战斧","forge"],["静思","forge"]]){
  const m=mock([owned(name,"b")]);await assert.rejects(mutate(m.c,ctx,{action,name}),/本世界同名装备/);assert.ok(m.calls.every(v=>v.sql.startsWith("SELECT")));
  const reserved=mock([],[{id:"auction",name}]);await assert.rejects(mutate(reserved.c,ctx,{action,name}),/本世界同名装备/);assert.ok(reserved.calls.every(v=>v.sql.startsWith("SELECT")));
 }
});
test("authority buys returned original with paid upgrades, not a fresh instance",async()=>{
 const recycled:UniqueItem={id:"original",name,state:"system",owner_id:null,upgrade_paid:1250,unlocked:1};
 const m=mock([recycled]);await mutate(m.c,ctx,{action:"buy",name});assert.deepEqual(m.calls.find(v=>v.sql.startsWith("UPDATE wallets"))?.args,["a","462.50"]);assert.deepEqual(m.calls.find(v=>v.sql.startsWith("UPDATE economy_items SET owner_id"))?.args,["original","a","w"]);assert.ok(!m.calls.some(v=>v.sql.startsWith("INSERT INTO economy_items")));
});
