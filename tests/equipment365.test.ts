import {auditedSource367} from "./helpers/auditedSource367.js";
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {templates,validLoadout} from "../src/equipment.js";
import {recruitPool} from "../src/recruitment.js";
const r=JSON.parse(readFileSync("public/equipment365.json","utf8"));
test("equipment report matches canonical engine inputs and all 72 unique names",()=>{
 assert.equal(r.version,"3.0.65");assert.equal(r.items.length,72);assert.deepEqual(r.items.map((x:any)=>x.name),templates.map(t=>t[1]));
 for(const [name,hash] of Object.entries(r.sources))assert.equal(createHash("sha256").update(auditedSource367(name)).digest("hex"),hash);
});
test("all duel conditions paired with physical and magic carrier and two sides; no invented draws",()=>{
 for(const i of r.items){assert.equal(i.cases.length,4);assert.equal(new Set(i.cases.map((c:any)=>c.carrier)).size,2);assert.equal(new Set(i.cases.map((c:any)=>c.map)).size,2);
 for(let k=0;k<3;k++){const a=i.cases.map((c:any)=>c.outcomes[k]),v=i.comparisons[k];assert.equal(v.games,4);assert.equal(v.wins,a.filter((n:number)=>n===1).length);assert.equal(v.losses,a.filter((n:number)=>n===-1).length);assert.equal(v.unfinished,a.filter((n:number)=>n===0).length);assert.equal(v.up,i.cases.filter((c:any)=>c.outcomes[0]===-1&&c.outcomes[k]===1).length);assert.equal(v.down,i.cases.filter((c:any)=>c.outcomes[0]===1&&c.outcomes[k]===-1).length);}
 }
 assert.equal(r.summary.formats.find((x:any)=>x.format===1).games,864);assert.equal(r.summary.games,r.summary.settled+r.summary.unfinished);
});
test("four legal distinct-slot sets in each team format, no duplicate hero or gear",()=>{
 for(const f of [3,5]){const teams=r.teams.filter((t:any)=>t.format===f);assert.equal(teams.length,4);assert.equal(new Set(teams.map((t:any)=>t.set)).size,4);for(const t of teams){assert.equal(t.a.length,f);assert.equal(t.b.length,f);const all=[...t.a,...t.b,...t.bench.flat()];assert.equal(new Set(all).size,all.length);assert.equal(new Set(t.items).size,4);assert.deepEqual(t.twoItems,t.items.slice(0,2));const load={items:Object.fromEntries(t.items.map((name:string)=>[templates.find(x=>x[1]===name)![0],{name,level:0,unlocked:0}]))};assert.ok(validLoadout(t.carrier,load));assert.equal(t.cases.length,2);}}
});
test("all single-item strengthening audit covers all heroes and effects remain explicitly pending",()=>{
 for(const row of r.audit)assert.equal(row.valid+row.invalid,recruitPool(12).length*templates.length);
 const pending=r.items.filter((x:any)=>x.pending.length).map((x:any)=>x.name);assert.deepEqual(pending,["坚毅面甲","烛光冠","踏雪之靴","聚能之戒","清心戒","急救徽章"]);
 assert.ok(!readFileSync("src/server.ts","utf8").includes("EquipmentReview365"));
});
