import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {roster} from "../src/hex.js";
import {facing,poseFrames,pixelHero,atlasHero,terrainNames,objectNames} from "../src/pixelArt325.js";
const size=(url:string)=>{const b=readFileSync("public"+url);assert.equal(b.subarray(1,4).toString(),"PNG");return [b.readUInt32BE(16),b.readUInt32BE(20)]};
test("all playable hero and companion portraits and 8x15 original animation sheets exist",()=>{
 assert.equal(roster.length,13);
 for(let i=0;i<roster.length;i++){assert.deepEqual(size(pixelHero(i)),[40,40]);assert.deepEqual(size(atlasHero(i)),[600,320])}
 assert.deepEqual(size("/art/v325/terrain.png"),[96,192]);assert.deepEqual(size("/art/v325/objects.png"),[224,32]);assert.equal(terrainNames.length,6);assert.equal(objectNames.length,7)
});
test("eight screen directions resolve reliably and zero motion preserves fallback",()=>{
 assert.deepEqual([[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1],[1,0],[1,1]].map(([x,y])=>facing(x,y)),[0,1,2,3,4,5,6,7]);assert.equal(facing(0,0,6),6);
});
test("pose frames are within atlas and contain distinct walking attack casting and death frames",()=>{
 for(const pose of ["idle","walk","attack","cast","hurt","death","still"] as const)assert.ok(poseFrames(pose).every(n=>n>=0&&n<15));assert.equal(new Set(poseFrames("walk")).size,4);assert.equal(new Set(poseFrames("death")).size,3)
});
