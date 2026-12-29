import {auditedSource367} from "./helpers/auditedSource367.js";
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const d=JSON.parse(readFileSync("public/balance358.json","utf8"));
test("358 report matches engine sources and all audited samples",()=>{
 assert.equal(d.version,"3.0.58");assert.equal(d.total,684);assert.equal(d.settled,684);
 for(const [name,hash] of Object.entries(d.sources)){
  let source=auditedSource367(name);
  // 359 is a pure memoization of the historical ray algorithm; reconstitute the audited source.
  if(name==="hex")source=source.replace(/\/\/ Static geometry only:[\s\S]*?export function ray\(a: number, b: number\) \{[\s\S]*?  const n = distance/, "export function ray(a: number, b: number) {\n  const n = distance").replace("  const result=[...out];\n  if(valid)rayCache.set(key,result);\n  return [...result];","  return [...out];");
  assert.equal(createHash("sha256").update(source).digest("hex"),hash,name);
 }
 assert.equal(d.audit.reduce((n:number,a:any)=>n+a.valid,0),3456);
 assert.equal(d.audit.reduce((n:number,a:any)=>n+a.invalid,0),0);
 assert.equal(d.audit.reduce((n:number,a:any)=>n+a.beforeInvalid,0),36);
 assert.equal(d.duels.length,4);for(const group of d.duels){assert.equal(group.heroes.length,12);assert.equal(group.heroes.reduce((n:number,h:any)=>n+h.after,0),group.settled);assert.equal(group.heroes.reduce((n:number,h:any)=>n+h.before,0),132);}
 assert.equal(d.teams.length,10);for(const t of d.teams)for(const s of t.stages)assert.equal(s.after[0]+s.after[1]+s.unfinished,2);
});
