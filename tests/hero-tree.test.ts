import test from "node:test";
import assert from "node:assert/strict";
import {heroTree,treeHeroIds,treeState,growthSummary} from "../src/heroTree.js";
import {branchNodes,growthCosts,hasNode,defaultBuild,validBuild} from "../src/growth.js";
import {roster,help,costs,cds} from "../src/hex.js";
test("all twelve trees reflect canonical growth and skill data exactly",()=>{
 assert.equal(treeHeroIds.length,12);assert.throws(()=>heroTree(8));
 for(const id of treeHeroIds){
  const tree=heroTree(id);assert.equal(tree.name,roster[id].name);
  assert.deepEqual(tree.trunk.map(n=>n.level),[1,2,3]);
  assert.equal(tree.trunk[1].desc,help[id]);assert.equal(tree.trunk[1].ap,costs[id]);assert.equal(tree.trunk[1].cd,cds[id]);
  assert.equal(tree.routes.length,2);
  for(const r of tree.routes){
   assert.deepEqual(r.nodes.map(n=>n.level),[4,6,8]);
   for(const n of r.nodes){const b=branchNodes[id].find(b=>b.level===n.level&&b.route===r.route)!;for(const k of ["name","desc","ap","cd","range"] as const)assert.equal(n[k],b[k]);}
  }
 }
});
test("level and route states agree with server eligibility and unchanged cost curve",()=>{
 for(const id of treeHeroIds)for(let level=1;level<=8;level++){
  assert.deepEqual(growthSummary(level),{level,points:level-1,cost:growthCosts[level-1]});
  for(const route of (level<4?[null]:[0,1]) as (0|1|null)[]){
   const b={...defaultBuild(id),level,route};assert.ok(validBuild(id,b));
   for(const r of heroTree(id).routes)for(const n of r.nodes)assert.equal(treeState(n,b)==="unlocked",hasNode({build:b},r.route,n.level));
  }
 }
 assert.equal(treeState(heroTree(0).routes[0].nodes[0],{level:4,route:null}),"choice");
 assert.equal(heroTree(1).routes[1].nodes[0].companion,true);
});
