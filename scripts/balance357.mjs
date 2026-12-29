// Offline deterministic current-engine diagnostics; no DB access; candidate phases mutate only process-local roster objects.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {fresh,roster,unitStats,view,play,distance} from '../src/hex.ts';
import {tacticalStep} from '../src/tacticsAI.ts';
import {initialBuild,recruitPool} from '../src/recruitment.ts';
import {cap,validBuild} from '../src/growth.ts';
import {gearSummary,validLoadout,isMagic,templates,pendingEffects} from '../src/equipment.ts';
import {moveHint} from '../src/battleMapMath.ts';
import {mapDef,seasonMaps} from '../src/mapFeatures.ts';
if(process.env.DATABASE_URL||process.env.RAILWAY_ENVIRONMENT)throw Error('Offline only');
const phase=process.argv[2]??'all';
const candidateChanges=[{id:8,hp:50,atk:8},{id:5,hp:90,atk:9},{id:2,hp:80,atk:8},{id:12,atk:8}];
const focusedChanges=[{id:8,hp:40,atk:6},{id:1,hp:68,matk:6},{id:5,hp:90,atk:9},{id:6,hp:95,atk:8},{id:2,hp:80,atk:10,def:7},{id:12,hp:83,atk:9}];
if(phase.startsWith('candidate'))for(const {id,...stats} of (phase.startsWith('candidateB')?focusedChanges:candidateChanges))Object.assign(roster[id],stats);
const ids=recruitPool(12),rng=seed=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
const stages=[{id:'rookie',label:'Lv.1 · 无装备',level:1,route:null},{id:'core',label:'Lv.2 · 无装备',level:2,route:null},{id:'route0',label:'Lv.8 · 路线一',level:8,route:0},{id:'route1',label:'Lv.8 · 路线二',level:8,route:1}];
const gear=(name,level=0)=>({name,level,unlocked:level});
const kit=(id,level=0)=>({items:isMagic(id)?{'武器':gear('秘法权杖',level),'头盔':gear('秘银头冠',level),'胸甲':gear('衬甲',level),'鞋':gear('疾风之靴',level),'戒指':gear('智慧之戒',level)}:{'武器':gear('精钢长剑',level),'头盔':gear('钢铁头盔',level),'胸甲':gear('衬甲',level),'鞋':gear('布靴',level),'戒指':gear('力量之戒',level)}});
function build(id,stage,loadout){
 const b=initialBuild(id);b.level=stage.level;b.route=stage.route;
 let left=b.level-1;
 for(const k of [isMagic(id)?'matk':'atk','hp','def','mdef']){const n=Math.min(left,cap(id,k));b.points[k]=n;left-=n;}
 if(loadout)b.equipment=loadout;
 assert.ok(validBuild(id,b),JSON.stringify({id,stage,b,issues:gearSummary(id,loadout).issues}));return b;
}
function simulate(a,b,format,map,seed,builds,meta){
 const seen=new Set();for(const [id,build] of Object.entries(builds)){assert.ok(validBuild(Number(id),build));for(const g of Object.values(build.equipment?.items??{})){assert.ok(!seen.has(g.name),'Duplicate equipment in world: '+g.name);seen.add(g.name)}}
 assert.equal(new Set([...a,...b]).size,a.length+b.length);
 const saved=Math.random;Math.random=rng(seed);
 try{
  let s=fresh(map,[{starters:a,bench:[],builds:Object.fromEntries(a.map(id=>[id,builds[id]]))},{starters:b,bench:[],builds:Object.fromEntries(b.map(id=>[id,builds[id]]))}],{mode:format});
  for(const id of [...a,...b])assert.deepEqual(s.units[id].build,builds[id],'engine must accept specified build');
  let actions=0,limit=format===1?300:format===3?750:950;
  while(!s.winner&&actions<limit&&(format===1||s.round<=35)){const next=step(s,format);assert.equal(next.version,s.version+1);s=next;actions++;}
  const metrics=Object.values(s.metrics.heroes);
  return {a,b,format,map,seed,...meta,winner:s.winner||0,round:s.round,actions,score:s.score,metrics:metrics.map(m=>[m.id,m.damage,m.healing,m.scoringRounds,m.deaths,m.acted])};
 }finally{Math.random=saved;}
}
// Alternative strategy sensitivity: ranged duellist retreats after attacking a visible melee foe. No hidden information.
function step(s,format){
 if(phase==='kite'&&format===1){
  const side=s.units[s.order[0]].side,v=view(s,side),a=v.units.find(u=>u.id===v.actor);
  const foes=v.units.filter(u=>u.side!==side&&!u.under&&!u.protection&&unitStats(u).rng===1);
  if(a?.hit&&unitStats(a).rng>1&&foes.length&&a.moves>0){
   const board=mapDef(v.mapId).tiles,minDist=p=>Math.min(...foes.map(f=>distance(p,f.pos)));
   const current=minDist(a.pos),goal=Math.max(...foes.map(f=>unitStats(f).mov+unitStats(f).rng));
   if(current<goal){const options=board.flatMap((t,k)=>moveHint(v,k)&&!t.spawn&&minDist(k)>current?[k]:[]).sort((x,y)=>minDist(y)-minDist(x)||x-y);
    for(const k of options)try{return play(s,side,'move',k)}catch{}
   }
  }
 }
 return tacticalStep(s,format===1?'pursuit':'objective');
}
function pairSeed(i,j){return 357000+i*13+j;}
function pairMap(i,j){return seasonMaps[1][(i+j)%2];}
const cases=[];
function done(kind){console.log(kind,cases.length,'completed, settled',cases.filter(c=>c.winner).length)}
if(phase==='all'||phase.startsWith('duel')){
 for(const stage of stages.filter(s=>phase==='all'||phase==='duel'||phase==='duel-'+s.id)){
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
   const a=ids[i],b=ids[j],builds={[a]:build(a,stage),[b]:build(b,stage)},map=pairMap(i,j),seed=pairSeed(i,j);
   cases.push(simulate([a],[b],1,map,seed,builds,{kind:'duel',stage:stage.id}),simulate([b],[a],1,map,seed,builds,{kind:'duel',stage:stage.id}));
  }
  done(stage.id);
 }
}
if(['holdout','candidate','kite','candidateB','candidateB-original'].includes(phase)){
 const stage=stages[1];
 for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
  const a=ids[i],b=ids[j],builds={[a]:build(a,stage),[b]:build(b,stage)},map=phase==='candidateB-original'?pairMap(i,j):seasonMaps[1][1-(i+j)%2],seed=pairSeed(i,j)+(phase==='candidateB-original'?0:10000);
  cases.push(simulate([a],[b],1,map,seed,builds,{kind:'diagnostic',stage:phase}),simulate([b],[a],1,map,seed,builds,{kind:'diagnostic',stage:phase}));
 }
 done(phase);
}
if(phase==='all'||phase==='gear'){
 const stage=stages[2];
 // Ring pairing covers every hero as the equipped and unequipped combatant; identical route, map and seed as naked full matrix.
 const seen=new Set();
 for(let i=0;i<ids.length;i++){
  const j=(i+5)%ids.length,lo=Math.min(i,j),hi=Math.max(i,j),key=lo+':'+hi;if(seen.has(key))continue;seen.add(key);
  const a=ids[lo],b=ids[hi],seed=pairSeed(lo,hi),map=pairMap(lo,hi);
  for(const equipped of [a,b])for(const level of [0,1]){
   const loadout=kit(equipped,level),g=gearSummary(equipped,loadout);
   assert.equal(g.issues.length,0);const builds={[a]:build(a,stage,equipped===a?loadout:undefined),[b]:build(b,stage,equipped===b?loadout:undefined)};
   cases.push(simulate([a],[b],1,map,seed,builds,{kind:'gear',stage:stage.id,equipped,gearLevel:level,cost:g.cost,gearScore:g.score}),simulate([b],[a],1,map,seed,builds,{kind:'gear',stage:stage.id,equipped,gearLevel:level,cost:g.cost,gearScore:g.score}));
  }
 }
 done('gear');
}
const lineups={
 3:[
  ['续航 vs 爆发',[0,6,7],[5,10,11]],
  ['召唤控制 vs 游击',[1,3,9],[2,4,12]],
  ['前排炮手 vs 法术控制',[0,5,12],[3,7,11]],
  ['远程控制 vs 近战突袭',[2,3,11],[4,5,10]],
  ['召唤续航 vs 破盾阵地',[1,6,7],[9,10,12]],
  ['混合阵容对照',[0,2,10],[1,4,11]],
 ],
 5:[
  ['续航控制 vs 爆发游击',[0,1,3,6,7],[2,4,5,10,11]],
  ['双前排 vs 法术阵地',[0,4,5,9,10],[1,2,3,11,12]],
  ['均衡阵容对照',[0,2,6,10,12],[1,3,5,7,11]],
  ['召唤保护 vs 近战突击',[1,3,7,9,12],[0,2,4,5,10]],
 ]
};
function teamGear(a,b){
 // One unique gear per hero; paired slot/cost allows identical club expenditure.
 const pairs=[['武器','铁锋','秘法权杖'],['头盔','钢铁头盔','铁盔'],['胸甲','生命战甲','衬甲'],['鞋','疾风之靴','布靴'],['戒指','尖晶戒','力量之戒']];
 const result={};
 for(let k=0;k<a.length;k++){
  const [slot,x,y]=pairs[k];let left=x,right=y;
  if(k===0){if(!isMagic(b[k]))right='精钢长剑';if(isMagic(a[k])&&!isMagic(b[k]))left='秘法权杖';}
  if(k===4&&isMagic(b[k]))right='智慧之戒';
  result[a[k]]={items:{[slot]:gear(left,1)}};result[b[k]]={items:{[slot]:gear(right,1)}};
 }
 assert.equal(a.reduce((n,id)=>n+gearSummary(id,result[id]).cost,0),b.reduce((n,id)=>n+gearSummary(id,result[id]).cost,0));
 return result;
}
if(phase==='all'||phase==='team'||phase==='candidate-team'||phase==='candidateB-team'){
 for(const format of [3,5])for(let i=0;i<lineups[format].length;i++){
  const [label,a,b]=lineups[format][i],seed=357700+i+format*10,map=seasonMaps[format][i%seasonMaps[format].length];
  const equipment=teamGear(a,b);
  for(const mode of phase.endsWith('-team')?['mixed']:['rookie','mixed','unique']){
   const builds=Object.fromEntries([...a,...b].map(id=>[id,build(id,mode==='rookie'?stages[0]:stages[2+id%2],mode==='unique'?equipment[id]:undefined)]));
   const teamCost=[a,b].map(list=>list.reduce((n,id)=>n+gearSummary(id,builds[id].equipment).cost,0));
   cases.push(simulate(a,b,format,map,seed,builds,{kind:'team',stage:mode,scenario:i,label,teamCost}),simulate(b,a,format,map,seed,builds,{kind:'team',stage:mode,scenario:i,label,teamCost:teamCost.slice().reverse()}));
  }
  done('team '+format+' '+i);
 }
}
writeFileSync((process.env.HCT_BALANCE_PREFIX??'/tmp/hct357-')+phase+'.json',JSON.stringify(cases));
console.log('RESULT',phase,cases.length,cases.filter(c=>c.winner).length);
