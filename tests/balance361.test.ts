import {auditedSource367} from "./helpers/auditedSource367.js";
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {roster} from "../src/hex.js";
import {pendingEffects,templates} from "../src/equipment.js";
const d=JSON.parse(readFileSync("public/balance361.json","utf8"));
test("361 report covers all phases, current rules and equipment catalog",()=>{
 assert.equal(d.version,"3.0.61");assert.equal(d.games,1076);assert.equal(d.settled,1076);
 assert.equal(d.phases.reduce((s:number,p:any)=>s+p.games,0),d.games);
 for(const [n,h] of Object.entries(d.sources))assert.equal(createHash("sha256").update(auditedSource367(n)).digest("hex"),h,n);
 assert.equal(roster[8].ap,4);assert.deepEqual(d.pendingEffects,pendingEffects);
 assert.equal(d.heroes.length,12);assert.equal(d.heroes.reduce((s:number,h:any)=>s+h.wins,0),132);
 for(const h of d.heroes)assert.equal(h.games,22);
 assert.deepEqual(d.gear.map((g:any)=>g.name),templates.map(t=>t[1]));
 for(const g of d.gear){assert.deepEqual(g.levels.map((l:any)=>l.level),[-1,0,3]);for(const l of g.levels){assert.equal(l.games,2);assert.equal(l.wins+l.losses+l.unfinished,2);}}
 assert.equal(d.audit.reduce((s:number,a:any)=>s+a.valid,0),3456);assert.equal(d.audit.reduce((s:number,a:any)=>s+a.invalid,0),0);
 assert.equal(d.teams.length,6);for(const t of d.teams){assert.equal(t.games,12);assert.equal(t.settled,12);assert.ok(t.benchAppearances>0);}
 assert.deepEqual(d.wolf.map((w:any)=>w.wins),[44,44,44,44,43,37]);
});
