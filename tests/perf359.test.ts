import test from "node:test";
import assert from "node:assert/strict";
import {ray,distance} from "../src/hex.js";
import {extendedTiles as cells} from "../src/mapFeatures.js";
function reference(a:number,b:number){
 const n=distance(a,b),out=new Set<number>();
 for(let i=1;i<n;i++){const scores=cells.map(t=>{const q=t.q*n-cells[a].q*(n-i)-cells[b].q*i,r=t.r*n-cells[a].r*(n-i)-cells[b].r*i;return q*q+q*r+r*r});const min=Math.min(...scores);scores.forEach((v,k)=>{if(v===min)out.add(k)})}
 return [...out];
}
test("cached rays preserve ordered ties, reverse direction, and caller mutation isolation",()=>{
 for(let a=0;a<cells.length;a+=7)for(let b=0;b<cells.length;b+=11){
  const expected=reference(a,b),first=ray(a,b);assert.deepEqual(first,expected);first.push(-1);
  assert.deepEqual(ray(a,b),expected);assert.deepEqual(ray(b,a),reference(b,a));
 }
});
