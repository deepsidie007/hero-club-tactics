import test from "node:test";
import assert from "node:assert/strict";
import {treeHeroIds} from "../src/heroTree.js";
import {roster,unitStats} from "../src/hex.js";
import {galleryStats,radarAxes,radarMax,skillNodes,skillGeometry,hexDist,keyOf} from "../src/heroGallery.js";
import {defaultBuild} from "../src/growth.js";
test("gallery lists exactly 12 signed hero identities, excludes companion, keeps engine stat source",()=>{
 assert.equal(treeHeroIds.length,12);assert.ok(!treeHeroIds.includes(8));
 for(const id of treeHeroIds){assert.deepEqual(galleryStats(id),unitStats({id}));assert.equal(skillNodes(id).length,8);const b=defaultBuild(id);assert.deepEqual(galleryStats(id,b),unitStats({id,build:b}));}
 assert.equal(radarMax.length,radarAxes.length);assert.ok(radarMax.every(x=>x>0));
});
test("all active skills produce bounded schematic geometry, passive nodes have no invented ranges",()=>{
 for(const id of treeHeroIds)for(const node of skillNodes(id)){
  const g=skillGeometry(id,node);
  if(node.kind==="passive")assert.equal(g,null);
  else {assert.ok(g);assert.ok(g!.cast.every(p=>hexDist(p)<=g!.range));assert.equal(new Set(g!.affected.map(keyOf)).size,g!.affected.length);}
 }
 const ball=skillNodes(3).find(n=>n.name==="引斥球")!;
 const gs=[0,1,2].map(axis=>skillGeometry(3,ball,axis)!);assert.ok(gs.every(g=>g.affected.length===9));assert.equal(new Set(gs.map(g=>g.affected.map(keyOf).sort().join(";"))).size,3);
 const collapse=skillNodes(3).find(n=>n.name==="空间崩塌")!;assert.equal(skillGeometry(3,collapse)!.affected.length,19);
 const line=skillNodes(11).find(n=>n.name==="烈焰封路")!;assert.ok([0,1,2].every(axis=>skillGeometry(11,line,axis)!.affected.length===3));
});
