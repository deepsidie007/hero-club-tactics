// Offline candidate study. No DB, no live assets, no mutation of shipped rules.
// Candidate AP overlays exist only in their own process; outcomes use real play().
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {fresh,roster,unitStats,view,play,distance} from '../src/hex.ts';
import {tacticalStep} from '../src/tacticsAI.ts';
import {initialBuild,recruitPool} from '../src/recruitment.ts';
import {cap,validBuild} from '../src/growth.ts';
import {gearSummary,validLoadout,isMagic,templates} from '../src/equipment.ts';
import {attackHint} from '../src/battleMapMath.ts';
import {movementRoutes} from '../src/movement.ts';
import {mapDef,seasonMaps} from '../src/mapFeatures.ts';
if(process.env.DATABASE_URL||process.env.RAILWAY_ENVIRONMENT)throw Error('Offline only');
const phase=process.argv[2],ids=recruitPool(12),rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const originalWolfAP=roster[8].ap;
if(phase==='wolf3')roster[8].ap=3;
if(phase==='wolf2')roster[8].ap=2;
if(phase==='wolfHybrid'||phase==='teamHybrid')Object.assign(roster[8],{ap:2,hp:40,atk:6});
if(phase==='wolfHybrid2'||phase==='teamHybrid2'){Object.assign(roster[8],{ap:2,hp:35,atk:5});Object.assign(roster[1],{hp:68,matk:6});}

function build(id,level,route,gear){const b=initialBuild(id);b.level=level;b.route=route;let left=level-1;
 for(const k of [isMagic(id)?'matk':'atk','hp','def','mdef']){const n=Math.min(left,cap(id,k));b.points[k]=n;left-=n}
 if(gear)b.equipment=gear;assert.ok(validBuild(id,b));return b;}
function step(s,policy){
 if(policy!=='standard'&&s.mode===1){
  const side=s.units[s.order[0]].side,v=view(s,side),a=v.units.find(u=>u.id===v.actor);
  if(a&&(policy==='counter'?a.id!==1&&a.id!==8:policy==='wind'?a.id===2:a.id===12)){
   const wolf=v.units.find(u=>u.id===8&&u.side!==side&&!u.under&&!u.protection);
   if(policy==='counter'&&wolf&&attackHint(v,wolf.pos))try{return play(s,side,'attack',wolf.pos)}catch{}
   const foes=v.units.filter(u=>u.side!==side&&!u.under&&!u.protection&&unitStats(u).rng===1);
   if(a.hit&&unitStats(a).rng>1&&foes.length){
    const minDist=k=>Math.min(...foes.map(u=>distance(k,u.pos))),cur=minDist(a.pos),tiles=mapDef(v.mapId).tiles;
    const options=[...movementRoutes(v)].filter(([k,r])=>!tiles[k].spawn&&r.hazards===0&&minDist(k)>cur).sort((x,y)=>minDist(y[0])-minDist(x[0])||x[1].ap-y[1].ap||x[0]-y[0]);
    for(const [k,r] of options)try{return play(s,side,'move',k,r.path)}catch{}
   }
  }
 }
 return tacticalStep(s,s.mode===1?'pursuit':'objective');
}
function sim(a,b,format,map,seed,builds,meta,bench=[[],[]],policy='standard'){
 const all=[...a,...b,...bench.flat()];assert.equal(new Set(all).size,all.length);const names=new Set();
 for(const id of all){assert.ok(validBuild(id,builds[id]));for(const g of Object.values(builds[id].equipment?.items??{})){assert.ok(!names.has(g.name));names.add(g.name)}}
 const old=Math.random;Math.random=rng(seed);
 try{let s=fresh(map,[{starters:a,bench:bench[0],builds:Object.fromEntries([...a,...bench[0]].map(i=>[i,builds[i]]))},{starters:b,bench:bench[1],builds:Object.fromEntries([...b,...bench[1]].map(i=>[i,builds[i]]))}],{mode:format});
 for(const id of all)assert.deepEqual(s.units[id].build,builds[id]);
 let actions=0;const cap= format===1?360:format===3?850:1050;
 while(!s.winner&&actions<cap&&(format===1||s.round<=42)){const next=step(s,policy);assert.equal(next.version,s.version+1);s=next;actions++}
 return {...meta,a,b,bench,format,map,seed,winner:s.winner||0,round:s.round,actions,score:s.score,metrics:Object.values(s.metrics.heroes).map(m=>[m.id,m.damage,m.healing,m.scoringRounds,m.deaths,m.acted])};
 }finally{Math.random=old}
}
const cases=[];
if(phase==='holdout'){
 for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
  const a=ids[i],b=ids[j],seed=361000+i*13+j,map=seasonMaps[1][(i+j+1)%2],builds={[a]:build(a,2,null),[b]:build(b,2,null)};
  for(const swap of [false,true])cases.push(sim(swap?[b]:[a],swap?[a]:[b],1,map,seed,builds,{kind:'holdout',swap}));
 }
}else if(['wolf4','wolf3','wolf2','counter','wolfHybrid','wolfHybrid2'].includes(phase)){
 for(const id of ids.filter(id=>id!==1))for(const map of seasonMaps[1]){
  const seed=361500+id*17+seasonMaps[1].indexOf(map),builds={1:build(1,2,null),[id]:build(id,2,null)};
  for(const swap of [false,true])cases.push(sim(swap?[id]:[1],swap?[1]:[id],1,map,seed,builds,{kind:phase,opponent:id,swap,wolfAP:roster[8].ap},undefined,phase==='counter'?'counter':'standard'));
 }
}else if(['wind','wind-reference','engineer','engineer-reference'].includes(phase)){
 const focus=phase.startsWith('wind')?2:12;
 for(const id of ids.filter(id=>id!==focus))for(const map of seasonMaps[1]){
  const seed=364000+focus*100+id*17+seasonMaps[1].indexOf(map),builds={[focus]:build(focus,2,null),[id]:build(id,2,null)};
  for(const swap of [false,true])cases.push(sim(swap?[id]:[focus],swap?[focus]:[id],1,map,seed,builds,{kind:phase,focus,opponent:id,swap},undefined,phase.endsWith('-reference')?'standard':phase));
 }
}else if(phase.startsWith('gear')){
 const shard=Number(phase.slice(4)),size=4;
 for(let index=shard;index<templates.length;index+=size){
  const t=templates[index],carrier=ids[index%12],opponent=ids[(index+5+Math.floor(index/12)%3)%12],map=seasonMaps[1][Math.floor(index/12)%2],seed=362000+index;
  assert.notEqual(carrier,opponent);
  for(const level of [-1,0,3]){
   const loadout=level<0?undefined:{items:{[t[0]]:{name:t[1],unlocked:level,level}}};
   if(loadout)assert.ok(validLoadout(carrier,loadout));
   const builds={[carrier]:build(carrier,8,carrier%2,loadout),[opponent]:build(opponent,8,opponent%2)};
   for(const swap of [false,true])cases.push(sim(swap?[opponent]:[carrier],swap?[carrier]:[opponent],1,map,seed,builds,{kind:'gear',index,name:t[1],quality:t[2],slot:t[0],carrier,opponent,level,swap,cost:gearSummary(carrier,loadout).cost,gearScore:gearSummary(carrier,loadout).score}));
  }
 }
}else if(['team','team3','team2','teamHybrid','teamHybrid2'].includes(phase)){
 if(phase==='team3')roster[8].ap=3;if(phase==='team2')roster[8].ap=2;
 // Six rotations for each mode; cyclic pairing rotates all hero identities; exposure is recorded.
 // All 12 hero identities are distinct in each match including bench; no gear in this reserve-specific study.
 for(const format of [3,5])for(let scenario=0;scenario<6;scenario++){
  const shuffled=[...ids.slice(scenario*2),...ids.slice(0,scenario*2)];
  const a=shuffled.slice(0,format),b=shuffled.slice(6,6+format);
  const n=format===3?2:1,bench=[shuffled.slice(format,format+n),shuffled.slice(6+format,6+format+n)];
  const builds=Object.fromEntries([...a,...b,...bench.flat()].map(id=>[id,build(id,8,id%2)]));
  const map=seasonMaps[format][scenario%seasonMaps[format].length],seed=363000+format*100+scenario;
  for(const swap of [false,true])cases.push(sim(swap?b:a,swap?a:b,format,map,seed,builds,{kind:phase,scenario,swap,wolfAP:roster[8].ap},swap?bench.slice().reverse():bench));
 }
}else throw Error('Invalid phase');
writeFileSync((process.env.HCT_BALANCE_PREFIX??'/tmp/hct361-')+phase+'.json',JSON.stringify(cases));
console.log('RESULT',phase,cases.length,cases.filter(c=>c.winner).length,'originalWolfAP',originalWolfAP);
