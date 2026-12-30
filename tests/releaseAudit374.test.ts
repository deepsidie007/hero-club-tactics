import test from "node:test";
import assert from "node:assert/strict";
import {releaseAudit374,type AuditRow} from "../src/releaseAudit374.js";
import {initialSeason} from "../src/season.js";
import {createRecruit,initialBuild,recruitPool} from "../src/recruitment.js";
function fixture():AuditRow{
 const season=initialSeason();season.recruit=createRecruit(12,5,7,0,100);
 season.recruit.phase="management";
 season.recruit.signed=recruitPool(12).map((id,i)=>({id,owner:i<6?0:1,price:30,build:initialBuild(id),played:0,history:[]}));
 return {members:[1,2].map(slot=>({id:"club"+slot,slot,wallet:true,funds:50000,held:0,ledger:50000,ledgerBroken:false})),season,heroes:season.recruit.signed.map(h=>({hero:h.id,club_id:"club"+(h.owner+1),build:structuredClone(h.build),played:0,earned:0})),gear:[],duplicates:0,facilitiesBroken:0};
}
test("preflight does not activate lock, report includes no raw assets and does not mutate",()=>{
 const row=fixture(),before=structuredClone(row),open=releaseAudit374(row,true,100),closed=releaseAudit374(row,false,100);
 assert.equal(open.backupVerification,"unverified");assert.equal(open.canOpen,true);assert.equal(closed.canOpen,false);assert.equal(closed.blocked,false);assert.deepEqual(row,before);
 assert.ok(!JSON.stringify(open).includes("club1"));assert.ok(!JSON.stringify(open).includes("signed"));
});
test("new empty world waits and doesn't invent missing assets",()=>{
 const r=fixture();r.season=null;r.heroes=[];r.members.pop();r.members[0].ledger=null;
 const d=releaseAudit374(r,false);assert.equal(d.blocked,false);assert.equal(d.canOpen,false);assert.equal(d.checks.find(x=>x.id==="roster")?.status,"waiting");
});
test("audit blocks wallet mismatch, overfreeze, missing wallet or broken ledger",()=>{
 for(const patch of [{ledger:1},{held:50001},{wallet:false},{ledgerBroken:true}]){
  const row=fixture();Object.assign(row.members[0],patch);const d=releaseAudit374(row,true);assert.equal(d.canOpen,false);assert.equal(d.checks.find(x=>x.id==="wallet")?.status,"blocked");
 }
});
test("hero owner, mirror build/appearances, duplicate IDs and earned XP mismatch block",()=>{
 const cases=[(r:AuditRow)=>r.heroes[0].club_id="club2",(r:AuditRow)=>r.heroes[0].played++,(r:AuditRow)=>r.heroes[0].build={},(r:AuditRow)=>r.season!.recruit!.signed.push(r.season!.recruit!.signed[0]),(r:AuditRow)=>r.heroes[0].earned=20];
 for(const corrupt of cases){const r=fixture();corrupt(r);assert.equal(releaseAudit374(r,true).blocked,true);}
});
test("bound gear must match slot, grade, owner, state and build",()=>{
 const r=fixture(),h=r.season!.recruit!.signed[0];h.build.equipment={items:{"头盔":{name:"钢铁头盔",level:0,unlocked:0}}};r.heroes[0].build=structuredClone(h.build);r.gear=[{hero:h.id,slot:"头盔",name:"钢铁头盔",level:0,unlocked:0,mod:null,state:"owned",owner_id:"club1",club_id:"club1"}];
 assert.equal(releaseAudit374(r,true).blocked,false);
 for(const patch of [{owner_id:"club2"},{slot:"武器"},{level:1},{state:"system"},{unlocked:1}]){const x=structuredClone(r);Object.assign(x.gear[0],patch);assert.equal(releaseAudit374(x,true).checks.find(c=>c.id==="gear")?.status,"blocked");}
});
test("legacy unique copies warning not deletion or automatic block; inconsistent facilities block",()=>{
 const r=fixture();r.duplicates=2;let res=releaseAudit374(r,true);assert.equal(res.checks.find(c=>c.id==="unique")?.status,"warning");assert.equal(res.canOpen,true);r.facilitiesBroken=1;res=releaseAudit374(r,true);assert.equal(res.canOpen,false);
});
