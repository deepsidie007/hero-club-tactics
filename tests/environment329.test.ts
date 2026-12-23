import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {environmentTheme,terrainSheet,objectSheet,tileVariant,wallArt,shoreEdges} from "../src/environment329.js";
import {MAPS,onBoard,type MapId} from "../src/mapFeatures.js";
const size=(url:string)=>{const b=readFileSync("public"+url);assert.equal(b.subarray(1,4).toString(),"PNG");return [b.readUInt32BE(16),b.readUInt32BE(20)]};
test("four complete 64px environment sheets and ten object sprites exist",()=>{for(const theme of ["river","ruins","grove","frontier"] as const)assert.deepEqual(size(terrainSheet(theme)),[384,384]);assert.deepEqual(size(objectSheet),[640,64]);assert.equal(environmentTheme("arena5Grove"),"grove");assert.equal(environmentTheme("duel"),"river");assert.equal(environmentTheme("arena5"),"frontier")});
test("deterministic variants and shore edges use board neighbours only; bridge is not shore",()=>{const t={q:0,r:0,terrain:"深水"},n={q:1,r:0,terrain:"平原"},b={q:0,r:1,terrain:"桥梁"};assert.deepEqual(shoreEdges(t,new Map([["1,0",n],["0,1",b]])),[2]);for(const id of Object.keys(MAPS) as MapId[]){const tiles=MAPS[id].tiles;const lookup=new Map(tiles.filter((_,k)=>onBoard(id,k)).map(t=>[t.q+","+t.r,t]));for(const t of lookup.values()){const v=tileVariant(t.q,t.r);assert.ok(v>=0&&v<6);assert.equal(v,tileVariant(t.q,t.r));assert.ok(shoreEdges(t,lookup).every(i=>i>=0&&i<6))}}});
test("wall damage art follows current hp without affecting wall rules",()=>{assert.deepEqual([24,17,16,9,8,1,0].map(h=>wallArt(h)),["wall","wall","wallDamaged","wallDamaged","wallCritical","wallCritical","rubble"])});
