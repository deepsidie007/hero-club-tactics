import test from "node:test";
import assert from "node:assert/strict";
import {meshVertices,backingSize,packBatches} from "../src/webgl334.js";
test("hex mesh matches original hex clipping and atlas row, no texture bleed",()=>{
 const v=meshVertices({x:64,y:128,w:64,h:64},{w:384,h:384},{a:1,b:0,c:0,d:1,e:-64,f:-128},{x:0,y:0},"hex");
 assert.equal(v.length,60);assert.deepEqual(v.slice(0,2),[0,14]);
 assert.ok(v.filter((_,i)=>i%5===2).every(x=>x>64/384&&x<128/384));
 assert.ok(v.filter((_,i)=>i%5===3).every(y=>y>128/384&&y<192/384));
});
test("sprite vertices follow animated CSS affine transform, opacity and viewport origin",()=>{
 const v=meshVertices({x:80,y:120,w:40,h:40},{w:600,h:320},{a:2,b:0,c:0,d:2,e:-99,f:-143},{x:10,y:20},"quad",.65);
 assert.equal(v.length,30);assert.deepEqual(v.slice(0,2),[51,77]);assert.equal(v[4],.65);
});
test("GPU backing store scales with device pixel ratio and limits",()=>{
 assert.deepEqual(backingSize(400,800,3,4096),{w:800,h:1600});
 assert.deepEqual(backingSize(2000,1000,3,2048),{w:2048,h:1024});
});

test("packed buffers preserve painter order and vertex offsets across repeated texture URLs",()=>{
 const a=Array.from({length:30},(_,i)=>i), b=Array.from({length:60},(_,i)=>i+30);
 const p=packBatches([{url:"a",vertices:a},{url:"b",vertices:b},{url:"a",vertices:a}]);
 assert.deepEqual(p.draws,[{url:"a",first:0,count:6},{url:"b",first:6,count:12},{url:"a",first:18,count:6}]);
 assert.deepEqual([...p.data],[...a,...b,...a]);assert.equal(packBatches([]).data.length,0);
});
