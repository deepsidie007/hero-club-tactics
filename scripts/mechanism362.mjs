// Candidate-only experiment. Copies the current engine into an isolated temporary folder;
// never writes candidate behavior into src/, starts a server, or connects to a database.
import assert from 'node:assert/strict';
import {mkdtempSync,cpSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
if(process.env.DATABASE_URL||process.env.RAILWAY_ENVIRONMENT)throw Error('Offline only');
const [mode,variant]=process.argv.slice(2);
assert.ok(['bone','wind','mechanic','team'].includes(mode));
assert.ok(['reference','shared','commanded','mark','fort','combined','pool5','pool6','markRetreat','soulCommand'].includes(variant));
const dir=mkdtempSync(resolve('.mechanism362-'));
try{
 cpSync('src',dir+'/src',{recursive:true});
 const patch=(file,pairs)=>{let x=readFileSync(dir+'/src/'+file,'utf8');for(const [a,b] of pairs){assert.equal(x.split(a).length,2,'patch anchor '+a);x=x.replace(a,b)}writeFileSync(dir+'/src/'+file,x)};
 const shared=['shared','commanded','combined'].includes(variant),commanded=variant==='commanded',mark=['mark','combined','markRetreat'].includes(variant),fort=['fort','combined'].includes(variant);
 if(shared)patch('hex.ts',[
  ['u.guard = u.hit = u.counter = u.exposed = false;','u.guard = u.hit = u.counter = u.exposed = false;\n  if((u.id===1||u.id===8)&&s.units[1].gearUsed["studySharedAttack"]===s.round)u.hit=true;'],
  ['  for(const t of s.units){\n    if(t.pos<0||!t.hp||t.under)continue;','  if((u.id===1||u.id===8)&&u.hit)s.units[1].gearUsed["studySharedAttack"]=s.round;\n  for(const t of s.units){\n    if(t.pos<0||!t.hp||t.under)continue;']
 ]);
 if(variant==='pool5'||variant==='pool6'){
  const budget=Number(variant.slice(-1));
  patch('hex.ts',[
   ['  u.ap = unitStats(u).ap;u.gearAP=u.ap;','  u.ap = unitStats(u).ap;u.gearAP=u.ap;\n  if(u.id===1||u.id===8){const g=s.units[1].gearUsed;if(g.studyPoolRound!==s.round){g.studyPoolRound=s.round;g.studyPoolLeft='+budget+';}u.ap=Math.min(u.ap,g.studyPoolLeft);}'],
   ['  if(action==="guard")throw Error("主动防御已取消");','  if(action==="guard")throw Error("主动防御已取消");\n  const studyAPBefore=u.ap;'],
   ['  for(const t of s.units){\n    if(t.pos<0||!t.hp||t.under)continue;','  if((u.id===1||u.id===8)&&action!=="end")s.units[1].gearUsed.studyPoolLeft=Math.max(0,s.units[1].gearUsed.studyPoolLeft-Math.max(0,studyAPBefore-u.ap));\n  for(const t of s.units){\n    if(t.pos<0||!t.hp||t.under)continue;']
  ]);
 }
 if(variant==='soulCommand')patch('hex.ts',[
  ['u.guard = u.hit = u.counter = u.exposed = false;','u.guard = u.hit = u.counter = u.exposed = false;\n  if(u.id===8&&s.units[1].gearUsed.studySoulCommand!==s.round-1)u.hit=true;'],
  ['else if (id === 1) {\n      if (t.hp) t.slow = 2;','else if (id === 1) {\n      u.gearUsed.studySoulCommand=s.round;\n      if (t.hp) t.slow = 2;'],
  ['const foes=alive(s).filter(e=>melee(e)&&e.op!==s.round','const foes=alive(s).filter(e=>e.id!==8&&melee(e)&&e.op!==s.round']
 ]);
 if(commanded)patch('hex.ts',[['const foes=alive(s).filter(e=>melee(e)&&e.op!==s.round','const foes=alive(s).filter(e=>e.id!==8&&melee(e)&&e.op!==s.round']]);
 if(mark||fort)patch('hex.ts',[['    mult*(hunt?', '    mult'+(mark?'*(u.id===2&&basic&&t.mark>0?1.35:1)':'')+(fort?'*(u.id===12&&basic&&s.objects.some(f=>f.kind==="wall"&&f.owner===12&&f.hp&&distance(u.pos,f.pos)===1)?1.4:1)':'')+'*(hunt?']]);
 if(variant==='markRetreat')patch('hex.ts',[
  ['      strike(s, u, t, 1);','      if(u.id===2&&t.mark>0)u.gearUsed.studyRetreatRound=s.round;\n      strike(s, u, t, 1);'],
  ['      for(const e of foes)e.op=s.round;','      if(u.id===2&&foes.length&&u.gearUsed.studyRetreatRound===s.round){u.gearUsed.studyRetreatRound=-1;foes.length=0;}\n      for(const e of foes)e.op=s.round;']
 ]);
 const imp=n=>import(pathToFileURL(dir+'/src/'+n+'.ts').href);
 const {fresh,view,play,distance,unitStats,ray}=await imp('hex');
 const {plan,tacticalStep}=await imp('tacticsAI');
 const {initialBuild,recruitPool}=await imp('recruitment');
 const {cap,validBuild}=await imp('growth');
 const {isMagic}=await imp('equipment');
 const {attackHint,skillHint}=await imp('battleMapMath');
 const {movementRoutes}=await imp('movement');
 const {seasonMaps,mapDef}=await imp('mapFeatures');
 const ids=recruitPool(12),rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 function build(id,lv,route){const b=initialBuild(id);b.level=lv;b.route=lv>=4?route:null;let left=lv-1;for(const k of [isMagic(id)?'matk':'atk','hp','def','mdef']){const n=Math.min(left,cap(id,k));b.points[k]=n;left-=n}assert.ok(validBuild(id,b));return b}
 // The same visible-information policy is applied to reference and candidate.
 function act(s){
  const side=s.units[s.order[0]].side,v=view(s,side),a=v.units.find(x=>x.id===v.actor),tiles=mapDef(v.mapId).tiles;
  if(a&&[2,12].includes(a.id)&&(mode=== 'team'||mode=== (a.id===2?'wind':'mechanic'))){
   const foes=v.units.filter(t=>t.side!==side&&t.id!==8&&!t.under&&!t.protection&&!tiles[t.pos].spawn);
   const hittable=foes.filter(t=>attackHint(v,t.pos));
   if(a.id===2&&!a.hit&&!a.cd&&a.ap>=4){
    const t=hittable.find(t=>!t.mark&&skillHint(v,t.pos));if(t)try{return play(s,side,'skill',t.pos)}catch{}
   }
   if(a.id===12&&!a.hit&&!a.cd&&a.ap>=4&&hittable.length&&!v.objects.some(f=>f.kind==='wall'&&f.owner===12&&f.hp)){
    const ks=tiles.flatMap((t,k)=>distance(a.pos,k)===1&&skillHint(v,k)&&!hittable.some(f=>ray(a.pos,f.pos).includes(k))?[k]:[]);
    ks.sort((x,y)=>Math.min(...foes.map(t=>distance(t.pos,x)))-Math.min(...foes.map(t=>distance(t.pos,y)))||x-y);
    for(const k of ks)try{return play(s,side,'skill',k)}catch{}
   }
   if(s.mode===1&&a.hit&&foes.some(t=>unitStats(t).rng===1)){
    const melee=foes.filter(t=>unitStats(t).rng===1),dist=k=>Math.min(...melee.map(t=>distance(t.pos,k)));
    const routes=[...movementRoutes(v)].filter(([k,r])=>!tiles[k].spawn&&!r.hazards&&dist(k)>dist(a.pos)&&!(a.id===12&&v.objects.some(f=>f.owner===12&&f.hp&&distance(a.pos,f.pos)===1)&&!v.objects.some(f=>f.owner===12&&f.hp&&distance(k,f.pos)===1))).sort((x,y)=>dist(y[0])-dist(x[0])||x[1].ap-y[1].ap||x[0]-y[0]);
    for(const [k,r] of routes)try{return play(s,side,'move',k,r.path)}catch{}
   }
  }
  return tacticalStep(s,s.mode===1?'pursuit':'objective');
 }
 const rows=[];
 function sim(a,b,bench,format,map,seed,lv,meta){
  const all=[...a,...b,...bench.flat()];assert.equal(new Set(all).size,all.length);
  const builds=Object.fromEntries(all.map(id=>[id,build(id,lv,(meta.scenario??meta.opponent??0)%2)]));
  const old=Math.random;Math.random=rng(seed);
  try{
   let s=fresh(map,[{starters:a,bench:bench[0],builds},{starters:b,bench:bench[1],builds}],{mode:format});
   let actions=0,counts={wolfActive:0,ownerActive:0,windMarked:0,fortActive:0,wallCasts:0,scanCasts:0};
   while(!s.winner&&actions<(format===1?360:format===3?850:1050)&&(format===1||s.round<=42)){
    const before=s,u=s.units[s.order[0]],side=u.side; const n=act(s);assert.equal(n.version,s.version+1);
    // Actual accepted-event journal; count only events generated at this revision.
    const events=n.history[side-1].filter(e=>e.revision===n.version);
    for(const e of events){
     if(e.kind==='skill'&&e.actor===12&&!e.skillLevel)counts.wallCasts++;
     if(e.kind==='skill'&&e.actor===2&&!e.skillLevel)counts.scanCasts++;
     if(e.kind==='strike'&&e.actor===u.id&&['attack','skill'].includes(e.strike)){
      if(u.id===8)counts.wolfActive++;if(u.id===1)counts.ownerActive++;
      if(u.id===2&&e.strike==='attack'&&before.units[e.target]?.mark>0)counts.windMarked++;
      if(u.id===12&&e.strike==='attack'&&before.objects.some(f=>f.kind==='wall'&&f.owner===12&&f.hp&&distance(u.pos,f.pos)===1))counts.fortActive++;
     }
    }
    s=n;actions++;
   }
   rows.push({...meta,format,map,seed,lv,a,b,bench,winner:s.winner||0,round:s.round,actions,score:s.score,counts,metrics:Object.values(s.metrics.heroes).map(m=>[m.id,m.damage,m.healing,m.scoringRounds,m.deaths,m.acted])});
  }finally{Math.random=old}
 }
 if(mode!=='team'){
  const focus={bone:1,wind:2,mechanic:12}[mode];
  for(const opponent of ids.filter(id=>id!==focus))for(const lv of [2,8]){
   const map=seasonMaps[1][(opponent+Number(lv===8))%2],seed=3621000+focus*1000+opponent*11+lv;
   for(const swap of [false,true])sim(swap?[opponent]:[focus],swap?[focus]:[opponent],[[],[]],1,map,seed,lv,{focus,opponent,swap});
  }
 }else{
  for(const format of [3,5])for(let scenario=0;scenario<6;scenario++){
   const shuffled=[...ids.slice(scenario*2),...ids.slice(0,scenario*2)],a=shuffled.slice(0,format),b=shuffled.slice(6,6+format),n=format===3?2:1,bench=[shuffled.slice(format,format+n),shuffled.slice(6+format,6+format+n)];
   const map=seasonMaps[format][scenario%seasonMaps[format].length],seed=3628000+format*100+scenario;
   for(const swap of [false,true])sim(swap?b:a,swap?a:b,swap?bench.slice().reverse():bench,format,map,seed,8,{scenario,swap});
  }
 }
 writeFileSync((process.env.HCT_MECH_PREFIX??'/tmp/hct362-')+mode+'-'+variant+'.json',JSON.stringify(rows));
 console.log(mode,variant,rows.length,'settled',rows.filter(x=>x.winner).length);
}finally{rmSync(dir,{recursive:true,force:true})}
