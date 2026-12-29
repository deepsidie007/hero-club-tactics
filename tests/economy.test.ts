import test from "node:test";
import assert from "node:assert/strict";
import {templates} from "../src/equipment.js";
import {itemRule,money,cents,upgradeCost,sellValue,rotation,orderPool,auctionChoice,availableRelic,bidAllowed,fingerprint} from "../src/economy.js";
test("72 authoritative templates preserve economy prices, exact cents and recipe counts",()=>{
 assert.equal(templates.length,72);
 for(const r of templates){
  const q=itemRule(r[1]);assert.equal(q.price,Number(r[4])*100);
  assert.equal(q.relic,r[2]==="遗物");
  if(q.forge){assert.equal(q.forge,Number(r[12])*100);assert.ok(q.forge>sellValue(q.price,0));}
  assert.ok(Number.isInteger(sellValue(q.price,upgradeCost(q.price,1))));
 }
 assert.equal(itemRule("破甲战斧").forge,5600);assert.equal(itemRule("破甲战斧").fragments,4);assert.equal(sellValue(7000,0),4200);
 assert.equal(templates.filter(r=>r[2]==="制式").length,16);
 assert.equal(templates.filter(r=>r[2]==="遗物").length,18);
});
test("fractional upgrade cost and resale includes 30% paid, no mod fee",()=>{
 const p=itemRule("钢铁头盔").price;assert.equal(p,2500);
 assert.equal(upgradeCost(p,1),1250);assert.equal(upgradeCost(p,2),2500);assert.equal(upgradeCost(p,3),3750);
 assert.equal(sellValue(p,1250),1875);assert.equal(money(1875),"18.75");assert.equal(cents("12.50"),1250);
 assert.equal(money(cents("0.01")),"0.01");
 for(const bad of ["-1","1.001","NaN","1e4","Infinity","",undefined,null])assert.throws(()=>cents(bad as any));
});
test("rotation exhausts every 19-item cycle without repeating within a 3-item period",()=>{
 for(const q of ["精工","特性"] as const){
  assert.equal(orderPool("world",q,0).length,19);
  const seq=Array.from({length:19},(_,i)=>rotation("world",i+1,q));
  assert.ok(seq.every(p=>p.length===3&&new Set(p).size===3));
  const flat=seq.flat();for(let i=0;i<3;i++)assert.equal(new Set(flat.slice(19*i,19*(i+1))).size,19);
  assert.deepEqual(rotation("world",1,q),rotation("world",1,q));
 }
 const all=[...rotation("world",1,"精工"),...rotation("world",1,"特性")];assert.equal(new Set(all).size,6);assert.ok(!all.includes(auctionChoice("world",1,all)));
});
test("auction minimum, increment and available money",()=>{
 assert.ok(bidAllowed(7000,7000,0,7000));assert.ok(!bidAllowed(6999,7000,0,8000));
 assert.ok(!bidAllowed(7099,7000,7000,10000));assert.ok(bidAllowed(7100,7000,7000,7100));assert.ok(!bidAllowed(7100,7000,7000,7099));
});
test("idempotency fingerprint independent of request UUID/key order but not price",()=>{
 assert.equal(fingerprint({requestId:"a",action:"bid",amount:"70"}),fingerprint({amount:"70",action:"bid",requestId:"b"}));
 assert.notEqual(fingerprint({action:"bid",amount:"70"}),fingerprint({action:"bid",amount:"71"}));
});

test("rare auction rotation reuses an unsold original, skips open and owned relics, and permits destroyed templates",()=>{const pool=orderPool("world","遗物",2);const occupied=pool.map((name,i)=>({name,id:"item"+i,state:"owned",auction_open:false}));assert.equal(availableRelic("world",2,occupied),null);occupied[0].state="system";occupied[0].auction_open=true;occupied[1].state="system";assert.deepEqual(availableRelic("world",2,occupied),{name:pool[1],id:"item1"});occupied[0].state="destroyed";assert.deepEqual(availableRelic("world",2,occupied),{name:pool[0],id:undefined});});

test("360 every discounted strengthening refund rounds once to a whole cent, preserving approved refund rates",()=>{
 for(const t of templates)for(const rate of [0,5,10,15]){
  const p=itemRule(t[1]).price;let paid=0;
  for(const level of [1,2,3]){
   paid+=Math.round(upgradeCost(p,level)*(100-rate)/100);
   assert.equal(sellValue(p,paid),Math.round((p*60+paid*30)/100));
   assert.ok(Number.isSafeInteger(sellValue(p,paid)));
   assert.ok(sellValue(p,paid)<p+paid);
  }
 }
 assert.equal(sellValue(2500,1188),1856);
 assert.equal(sellValue(7000,3325),5198);
 for(const invalid of [[1],["1"],{},true])assert.throws(()=>cents(invalid as any));
});
