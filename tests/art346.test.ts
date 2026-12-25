import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {templates,slots} from "../src/equipment.js";
import {gearArt,gearArtNames} from "../src/equipmentArt346.js";
import {objectSheet,wallArt} from "../src/environment329.js";
const size=(url:string)=>{const b=readFileSync("public"+url);return [b.readUInt32BE(16),b.readUInt32BE(20)]};
test("72 equipment names map to distinct cells; slot fallback is safe",()=>{
 assert.equal(gearArtNames.length,72);assert.equal(new Set(gearArtNames).size,72);
 const catalog=templates.map(r=>r[1]);assert.deepEqual([...catalog].sort(),[...gearArtNames].sort());
 const cells=gearArtNames.map(n=>{const a=gearArt(n);return [a.src,a.x,a.y].join(",")});assert.equal(new Set(cells).size,72);
 for(const [i,slot] of slots.entries())assert.equal(gearArt(undefined,slot).index,i*12);
 assert.deepEqual(size("/art/v346/gear-1.png"),[384,384]);assert.deepEqual(size("/art/v346/gear-2.png"),[384,384]);
});
test("objects atlas retains the ten original frames and damage states",()=>{
 assert.equal(objectSheet,"/art/v346/objects.png");assert.deepEqual(size(objectSheet),[640,64]);
 assert.deepEqual([24,16,8,0].map(h=>wallArt(h)),["wall","wallDamaged","wallCritical","rubble"]);
});
