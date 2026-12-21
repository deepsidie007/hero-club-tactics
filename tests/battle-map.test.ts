import test from "node:test";
import assert from "node:assert/strict";
import {map} from "../src/catalog.js";
import {distance,fresh,view,play} from "../src/hex.js";
import {center,centers,bounds,fitCamera,zoomAt,clampCamera,moveHint,attackHint,hpChanges} from "../src/battleMapMath.js";
test("OpenCiv offset projection preserves all 127 axial tile identifiers and neighbor edges",()=>{
  assert.equal(centers.length,127);
  assert.equal(new Set(centers.map(c=>c.x+","+c.y)).size,127);
  let edges=0;
  for(let i=0;i<centers.length;i++)for(let j=i+1;j<centers.length;j++){
    const a=centers[i],b=centers[j],dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y);
    const adjacent=(dx===64&&dy===0)||(dx===32&&dy===50);
    assert.equal(adjacent,distance(i,j)===1);
    if(adjacent)edges++;
  }
  assert.equal(edges,342);
  assert.deepEqual(center(-1,-1),{x:-96,y:-50});
  assert.equal(map.tiles.filter(t=>t.zone).length,7);
});
test("camera keeps selected zoom anchor stable and is bounded",()=>{
  for(const ax of [0,.35,1])for(const ay of [0,.6,1]){
    const c=zoomAt(fitCamera,2,ax,ay);
    assert.ok(Math.abs(c.x+bounds.w*ax/c.zoom-(fitCamera.x+bounds.w*ax))<1e-9);
    assert.ok(Math.abs(c.y+bounds.h*ay/c.zoom-(fitCamera.y+bounds.h*ay))<1e-9);
  }
  assert.equal(zoomAt(fitCamera,99).zoom,4.5);
  assert.equal(zoomAt(fitCamera,.001).zoom,.65);
  let c=clampCamera({...fitCamera,x:1e8,y:-1e8});
  assert.ok(Math.abs(c.x)<2000&&Math.abs(c.y)<2000);
});
test("map hints use the projected player view, preserve engine state, and cannot attack hidden units",()=>{
  const g=fresh(),side=g.units[g.order[0]].side,v=view(g,side),snapshot=JSON.stringify(g);
  let moves=map.tiles.map((_,i)=>i).filter(i=>moveHint(v,i));
  assert.ok(moves.length>0);
  for(const i of moves)assert.doesNotThrow(()=>play(g,side,"move",i));
  assert.equal(JSON.stringify(g),snapshot);
  assert.equal(moveHint(v,-1),false);
  for(const u of g.units.filter(u=>u.side!==side&&u.pos>=0&&!v.units.find(x=>x.id===u.id)))assert.equal(attackHint(v,u.pos),false);
});
test("snapshot HP effects ignore disappearance and skipped revisions",()=>{
  const a=view(fresh(),1),b=structuredClone(a);
  b.version++;
  const hero=b.units[0];hero.hp-=4;
  assert.deepEqual(hpChanges(a,b),[{id:hero.id,amount:-4}]);
  b.units=b.units.filter(u=>u.id!==hero.id);
  assert.deepEqual(hpChanges(a,b),[]);
  b.version++;
  assert.deepEqual(hpChanges(a,b),[]);
});
