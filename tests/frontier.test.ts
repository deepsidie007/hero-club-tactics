import test from "node:test";
import assert from "node:assert/strict";
import {MAPS,extendedTiles,getFeature} from "../src/mapFeatures.js";
import {fresh,play,view,distance,ray} from "../src/hex.js";
import {boundsFor,viewportBounds,zoomAt,allCenters,moveHint,skillHint} from "../src/battleMapMath.js";
import {map} from "../src/catalog.js";
const pos=(q:number,r:number)=>extendedTiles.findIndex(t=>t.q===q&&t.r===r);
test("the extended board preserves original IDs, adds 90 symmetric playable tiles, and has a larger frame",()=>{
 assert.equal(extendedTiles.length,217);
 assert.deepEqual(extendedTiles.slice(0,127),map.tiles);
 assert.equal(allCenters.length,217);
 for(const t of MAPS.frontier.tiles.slice(127)){
   assert.equal(t.ap>0,true);
   const mirror=MAPS.frontier.tiles[pos(-t.q,-t.r)];
   assert.equal(mirror.terrain,t.terrain);assert.equal(mirror.ap,t.ap);
 }
 assert.ok(boundsFor("frontier").w>boundsFor("river").w);
 for(const ratio of [.5,1,2.5]){
  const b=viewportBounds(boundsFor("frontier"),ratio);
  assert.ok(b.w>=boundsFor("frontier").w&&b.h>=boundsFor("frontier").h);
  const c=zoomAt({...b,zoom:1},2,.3,.7,b);
  assert.ok(Math.abs(c.x+b.w*.3/c.zoom-(b.x+b.w*.3))<1e-8);
 }
});
test("outer ring movement, scan and pairing work only on frontier",()=>{
 const s=fresh("frontier");for(const u of s.units)u.pos=-1;
 const a=s.units[2];a.pos=pos(-6,0);a.ap=8;a.moves=4;a.protection=false;s.order=[2];
 const k=pos(-7,0);assert.ok(k>=127&&distance(a.pos,k)===1);
 assert.equal(moveHint(view(s,1),k),true);assert.equal(play(s,1,"move",k).units[2].pos,k);
 assert.equal(skillHint(view(s,1),k),true);assert.ok(view(play(s,1,"skill",k),1).scan.includes(k));
 const old=structuredClone(s);old.mapId="river";old.objects=[];
 assert.throws(()=>play(old,1,"move",k));assert.throws(()=>play(old,1,"skill",k));
 const portal=pos(-7,2);a.pos=portal;assert.equal(getFeature(s,portal)?.kind,"portal");
 assert.equal(play(s,1,"interact",portal).units[2].pos,pos(7,-2));
 assert.ok(ray(pos(-8,0),pos(-6,0)).includes(k));
});
