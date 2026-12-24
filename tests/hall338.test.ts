import {test} from "node:test";
import assert from "node:assert/strict";
import {hallActors,hallPatrols,hallRect} from "../src/hall338";
test("lobby patrols use existing idle/walk atlas frames, move both ways and stay in separate lanes",()=>{
 for(let i=0;i<hallPatrols.length;i++){
  const p=hallPatrols[i],period=2*(p.pause+p.travel),samples=Array.from({length:Math.ceil(period/50)},(_,n)=>hallActors(n*50)[i]);
  assert.ok(samples.some(s=>s.pose==="idle"));assert.ok(samples.some(s=>s.pose==="walk"));
  assert.ok(samples.some(s=>s.direction>=5));assert.ok(samples.some(s=>s.direction>=1&&s.direction<=3));
  for(const a of samples){assert.ok(a.x>=p.from[0]-1e-8&&a.x<=p.to[0]+1e-8&&a.y>=.87-1e-8&&a.y<=.96+1e-8);assert.ok(a.pose==="idle"?a.frame===0||a.frame===1:a.frame>=2&&a.frame<=5)}
  assert.ok(new Set(samples.map(s=>s.x)).size>20)
 }
});
test("reduced motion keeps all lobby heroes static; framing keeps all lanes on screen",()=>{
 assert.deepEqual(hallActors(0,true),hallActors(42000,true));
 for(const [w,h] of [[800,500],[360,110],[900,700]]){
  const r=hallRect(w,h,1.5);assert.equal(r.width,w);
  for(const a of hallActors(0)){const x=r.x+a.x*r.width,y=r.y+a.y*r.height;assert.ok(x>0&&x<w&&y>0&&y<h)}
 }
});
test("leisurely lobby patrol pauses for seconds and uses slower footsteps without changing combat",()=>{
 for(const [i,p] of hallPatrols.entries()){
  assert.ok(p.travel>=7500&&p.pause>=2500);
  const period=2*(p.pause+p.travel);
  const start=(p.pause-p.offset+period)%period;
  const a=hallActors(start)[i],b=hallActors(start+100)[i];
  assert.equal(a.pose,"walk");assert.equal(b.pose,"walk");assert.equal(a.frame,b.frame);
  const middle=hallActors(start+p.travel/2)[i];
  assert.ok(Math.abs(middle.x-(p.from[0]+p.to[0])/2)<1e-8)
 }
});
