import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {roster} from "../src/hex.js";
import {facing,poseFrames,pixelHero,atlasHero,terrainNames,objectNames} from "../src/pixelArt325.js";
const size=(url:string)=>{const b=readFileSync("public"+url);assert.equal(b.subarray(1,4).toString(),"PNG");return [b.readUInt32BE(16),b.readUInt32BE(20)]};
test("all playable hero and companion portraits and 8x15 new prototype animation sheets exist",()=>{
 assert.equal(roster.length,13);
 for(let i=0;i<roster.length;i++){assert.deepEqual(size(pixelHero(i)),[40,40]);assert.deepEqual(size(atlasHero(i)),[600,320])}
 assert.deepEqual(size("/art/v325/terrain.png"),[96,192]);assert.deepEqual(size("/art/v325/objects.png"),[224,32]);assert.equal(terrainNames.length,6);assert.equal(objectNames.length,7)
});
test("eight screen directions resolve reliably and zero motion preserves fallback",()=>{
 assert.deepEqual([[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1],[1,0],[1,1]].map(([x,y])=>facing(x,y)),[0,1,2,3,4,5,6,7]);assert.equal(facing(0,0,6),6);
});
test("pose frames are within atlas and contain distinct walking attack casting and death frames",()=>{
 for(const pose of ["idle","walk","attack","cast","hurt","death","still"] as const)assert.ok(poseFrames(pose).every(n=>n>=0&&n<15));assert.equal(new Set(poseFrames("walk")).size,4);assert.deepEqual(poseFrames("hurt"),[11,12]);assert.deepEqual(poseFrames("death"),[13,14])
});

test("V327 manifest and runtime atlas mappings match for all 13 characters",()=>{
 const m=JSON.parse(readFileSync("public/art/v327/manifest.json","utf8"));
 assert.deepEqual([...m.characters].sort(),roster.map(h=>h.id).sort());
 const mapping={idle:"idle",walk:"move",attack:"attack",cast:"cast",hurt:"hit",death:"death"} as const;
 for(const [pose,action] of Object.entries(mapping)){const a=m.actions[action];assert.deepEqual([...new Set(poseFrames(pose as keyof typeof mapping))],Array.from({length:a.count},(_,i)=>a.start+i));}
 for(let i=0;i<roster.length;i++){assert.equal(atlasHero(i),"/art/v327/atlas/"+roster[i].id+".png");assert.equal(pixelHero(i),"/art/v327/heroes/"+roster[i].id+".png");}
});
