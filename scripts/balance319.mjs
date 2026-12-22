// Offline, process-local stat probes. Never imported by the game or server.
// Candidate changes are diagnostic only, not a production ruleset.
import {writeFileSync} from 'node:fs';
import {fresh,roster,view,play,distance,unitStats} from '../src/hex.ts';
import {tacticalStep} from '../src/tacticsAI.ts';
import {defaultBuild,cap,validBuild} from '../src/growth.ts';
import {mapDef} from '../src/mapFeatures.ts';
import {moveHint} from '../src/battleMapMath.ts';
import {recruitPool} from '../src/recruitment.ts';
import {isMagic} from '../src/equipment.ts';
import assert from 'node:assert/strict';
if(process.env.RAILWAY_ENVIRONMENT||process.env.DATABASE_URL)throw Error('Offline simulation only; disconnect from database and Railway');
const ids=recruitPool(12);
const profiles={
 baseline:[],
 light:[{id:8,atk:8,hp:50},{id:5,atk:9,hp:90},{id:2,atk:8,def:7},{id:12,atk:8,def:8}],
 focused:[{id:8,atk:7,hp:45},{id:5,atk:9,hp:85},{id:2,atk:9,def:7},{id:12,atk:9,def:8}],
};
const profile=process.argv[2]??'baseline',changes=profiles[profile];assert.ok(changes,'Unknown profile');
const mode=process.argv[3]??'duel',tiers=(process.env.HCT_TIERS??'0,1,2').split(',').map(Number),seedBase=Number(process.env.HCT_SEED??319000);
function rng(seed){let x=seed>>>0;return()=>((x=(Math.imul(1664525,x)+1013904223)>>>0)/4294967296);}
function build(id,tier){const b=defaultBuild(id);if(tier===0)return b;b.level=8;b.route=tier===1?0:1;let left=7;for(const k of [isMagic(id)?'matk':'atk','hp','def','mdef']){const n=Math.min(left,cap(id,k));b.points[k]=n;left-=n;}assert.ok(validBuild(id,b));return b;}
const policy=process.env.HCT_POLICY==='kite'?'kite':'standard';
// Alternate diagnostics only: after attacking, ranged duellists seek distance from
// a visible melee foe. It uses the player's filtered board and normal validator.
function diagnosticStep(s,format){
 if(policy==='kite'&&format===1){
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
function simulate(a,b,format,tier,map,seed){
 const saved=Math.random;Math.random=rng(seed);
 try{let s=fresh(map,[{starters:a,bench:[],builds:Object.fromEntries(a.map(id=>[id,build(id,tier)]))},{starters:b,bench:[],builds:Object.fromEntries(b.map(id=>[id,build(id,tier)]))}],{mode:format});let actions=0;
 while(!s.winner&&actions<(format===1?250:1800)&&(format===1||s.round<=45)){s=diagnosticStep(s,format);actions++;}
 return {a,b,format,tier,map,seed,winner:s.winner,round:s.round,actions,score:s.score,contributions:Object.values(s.metrics.heroes).map(({id,side,damage,healing,kills,deaths,altarRounds,scoringRounds})=>({id,side,damage,healing,kills,deaths,altarRounds,scoringRounds}))};
 }finally{Math.random=saved;}
}
const cases=[],original=changes.map(({id,...v})=>({id,...Object.fromEntries(Object.keys(v).map(k=>[k,roster[id][k]]))}));
try{
 for(const {id,...v} of changes)Object.assign(roster[id],v);
 if(mode==='duel'||mode==='all')for(const tier of tiers){let pair=0;for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){const map=pair%2?'duel':'duelGrove',seed=seedBase+pair;cases.push(simulate([ids[i]],[ids[j]],1,tier,map,seed),simulate([ids[j]],[ids[i]],1,tier,map,seed));pair++;}console.log(profile,'duel',tier,cases.filter(x=>x.format===1&&x.tier===tier&&x.winner).length);}
 if(mode==='team'||mode==='all')for(const format of [3,5])for(const tier of tiers){for(let sample=0;sample<4;sample++){const pool=ids.slice(),rand=rng(seedBase+100+sample);for(let j=pool.length-1;j>0;j--){const i=Math.floor(rand()*(j+1));[pool[j],pool[i]]=[pool[i],pool[j]];}const a=pool.slice(0,format),b=pool.slice(format,format*2),map=format===3?['river','ruins','grove'][sample%3]:['arena5','arena5Grove'][sample%2];cases.push(simulate(a,b,format,tier,map,seedBase+200+sample),simulate(b,a,format,tier,map,seedBase+200+sample));}console.log(profile,format,tier,cases.filter(x=>x.format===format&&x.tier===tier&&x.winner).length);}
}finally{for(const {id,...v} of original)Object.assign(roster[id],v);}
const heroes=ids.map(id=>({id,name:roster[id].name,duel:tiers.map(tier=>{const matches=cases.filter(c=>c.format===1&&c.tier===tier&&(c.a.includes(id)||c.b.includes(id)));return {tier,wins:matches.filter(c=>c.winner===(c.a.includes(id)?1:2)).length,losses:matches.filter(c=>c.winner&&c.winner!==(c.a.includes(id)?1:2)).length,unfinished:matches.filter(c=>!c.winner).length};})}));
const formats=[1,3,5].map(format=>({format,total:cases.filter(c=>c.format===format).length,settled:cases.filter(c=>c.format===format&&c.winner).length}));
writeFileSync('docs/v319-'+profile+'-'+mode+'-'+seedBase+(policy==='kite'?'-kite':'')+'.json',JSON.stringify({profile,policy,seedBase,tiers,changes:changes.map(({id,...v},i)=>({id,name:roster[id].name,before:original[i],after:v})),heroes,formats,cases}));
console.log(JSON.stringify({profile,formats,heroes}));
