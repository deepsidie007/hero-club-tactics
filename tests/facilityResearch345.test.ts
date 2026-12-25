import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {facilityTrialSnapshot} from "../src/facilityTrial344.js";
import {facilityIds} from "../src/facilityTrial344.js";
import {researchNodes,researchReport,researchUnlocked,constructionBudget,growthBudget,type ResearchData} from "../src/facilityResearch345.js";
import {heroTree,treeHeroIds} from "../src/heroTree.js";
import {MAPS,onBoard} from "../src/mapFeatures.js";
const data=(level:1|2|3|4=4):ResearchData=>({facilityTest:facilityTrialSnapshot(Object.fromEntries(facilityIds.map(id=>[id,level]))),wallet:{balance:50000,available:47000,frozen:3000,draft:600,fragments:5,cores:2,items:4,listed:1},trial:{exists:true,heroes:[{id:0,level:2},{id:3,level:4}],number:1,phase:"赛季进行中",points:6,wins:2,completed:3,champions:1,shared:0,archived:1,cash:420,draft:200}});
test("24 useful research nodes; actual level—not preview—controls availability, no report before snapshot",()=>{
 const start=data(1);for(const id of facilityIds){assert.equal(researchNodes[id].length,4);assert.ok(researchReport(id,1,start));for(const n of [2,3,4] as const)assert.equal(researchReport(id,n,start),null);assert.equal(researchReport(id,1,{}),null)}
 assert.equal(researchUnlocked(3,4),false);assert.equal(researchUnlocked(undefined,1),false)
 const full=data();const before=JSON.stringify(full);for(const id of facilityIds)for(const n of [1,2,3,4] as const){const report=researchReport(id,n,full);assert.ok(report);assert.ok(report.facts.length||report.note);assert.ok(!JSON.stringify(report).includes("NaN"))}assert.equal(JSON.stringify(full),before);
});
test("construction and training budgets use only confirmed cumulative costs",()=>{
 assert.equal(constructionBudget(1,4),350);assert.equal(constructionBudget(3,4),200);assert.equal(constructionBudget(4,1),0);
 assert.equal(growthBudget(2,4),90);assert.equal(growthBudget(4,2),0);
 const state=data();state.facilityTest=facilityTrialSnapshot({hall:4,training:3});
 const hall=researchReport("hall",4,state)!;assert.equal(hall.facts.find(f=>f.label==="全部升满还需")?.value,"1600 G");
 assert.equal(researchReport("training",3,state,{hero:0,level:4})?.facts.find(f=>f.label==="预计费用")?.value,"90 G");
 assert.equal(researchReport("training",4,state),null);
});
test("skill and map reports reflect original rules and map IDs, roster checks are read-only",()=>{
 const state=data();const h=treeHeroIds[0];const tree=heroTree(h);assert.equal(researchReport("academy",2,state,{hero:h})?.rows?.length,tree.trunk.length+tree.routes.flatMap(r=>r.nodes).length);
 assert.equal(researchReport("academy",3,state,{map:"duel"})?.facts.find(f=>f.label==="战场格")?.value,String(MAPS.duel.tiles.filter((_,i)=>onBoard("duel",i)).length));
 assert.equal(researchReport("healing",2,state,{team:5})?.facts.find(f=>f.label==="人数检查")?.value,"还需 3 人");
 assert.equal(researchReport("healing",2,state,{team:1})?.facts.find(f=>f.label==="人数检查")?.value,"人数足够");
 assert.ok(researchReport("forge",3,state,{slot:"武器"})?.rows?.length);
 assert.ok(researchReport("forge",4,state,{slot:"鞋"})?.rows?.length);
});
test("new pixel sprite atlas is 4x4 and terrain is 6x6, old map objects are not replaced",()=>{
 const b=readFileSync("public/art/v345/skills.png");assert.equal(b.readUInt32BE(16),256);assert.equal(b.readUInt32BE(20),256);
 for(const theme of ["river","ruins","grove","frontier"]){const a=readFileSync("public/art/v345/"+theme+".png");assert.equal(a.readUInt32BE(16),384);assert.equal(a.readUInt32BE(20),384)}
});
