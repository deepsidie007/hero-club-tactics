// Real Postgres + independent HTTP clients; this is a controlled QA driver, never a production AI club.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import pg from 'pg';
import {distance} from './dist-server/hex.js';
import {moveHint,attackHint} from './src/battleMapMath.ts';
import {mapDef,seasonMaps,wallAt,getFeature} from './dist-server/mapFeatures.js';
import {prize,points} from './dist-server/season.js';
const url=new URL(process.env.DATABASE_URL??'postgresql://localhost/missing');
const port=Number(process.env.HCT_E2E_PORT??5188),base='http://127.0.0.1:'+port;
if(!process.env.DATABASE_URL||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||process.env.HCT_DISPOSABLE_DB!=='1')throw Error('Explicit disposable local PostgreSQL required');
const db=new pg.Pool({connectionString:url.toString()});let server;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function start(){server=spawn(process.execPath,['dist-server/server.js'],{env:{...process.env,HCT_ENABLE_FORMAL:'1',PORT:String(port),RAILWAY_ENVIRONMENT:''},stdio:['ignore','inherit','inherit']});for(let i=0;i<60;i++){if(server.exitCode!==null)throw Error('server exited');try{if((await fetch(base+'/api/health')).ok)return}catch{}await sleep(150);}throw Error('server failed readiness');}
async function stop(){if(server&&server.exitCode===null){const done=once(server,'exit');server.kill('SIGTERM');await done;}}
const cookies=['','',''];
async function req(side,path,b,status=200){const r=await fetch(base+'/api/'+path,{method:b?'POST':'GET',headers:{'Content-Type':'application/json',cookie:cookies[side]},...(b?{body:JSON.stringify(b)}:{})});const c=r.headers.get('set-cookie');if(c)cookies[side]=c.split(';')[0];const d=await r.json();if(status!==null)assert.equal(r.status,status,`${path}: ${JSON.stringify(d)}`);return status===null?{status:r.status,d}:d;}
const request=b=>({...b,requestId:randomUUID()});
// Find a legal first step to the nearest objective. The test intentionally cooperates rather than measuring win rates.
function pathStep(v,goals){const u=v.units.find(x=>x.id===v.actor);if(!u||!goals.length||goals.includes(u.pos))return null;const tiles=mapDef(v.mapId).tiles,occupied=new Set(v.units.filter(x=>x.id!==u.id&&!x.under).map(x=>x.pos));const target=new Set(goals);const traversable=k=>!!tiles[k]?.ap&&!wallAt(v,k)&&!occupied.has(k)&&!v.holes.some(x=>x.pos===k)&&(!tiles[k].spawn||tiles[k].spawn===(u.side===1?'blue':'red'))&&getFeature(v,k)?.kind!=='trap';const seen=new Set([u.pos]),queue=[];for(let k=0;k<tiles.length;k++)if(distance(u.pos,k)===1&&moveHint(v,k)&&traversable(k)){queue.push({k,first:k});seen.add(k);}for(let j=0;j<queue.length;j++){const {k,first}=queue[j];if(target.has(k))return first;for(let n=0;n<tiles.length;n++)if(!seen.has(n)&&distance(k,n)===1&&traversable(n)){seen.add(n);queue.push({k:n,first});}}return null;}
function choose(v){const u=v.units.find(x=>x.id===v.actor);if(!u)return ['end',0];const tiles=mapDef(v.mapId).tiles;if(v.mode!==1){if(v.side===2||u.id===8||tiles[u.pos].zone)return ['end',0];const goals=tiles.flatMap((t,k)=>t.zone?[k]:[]);const step=pathStep(v,goals);return step===null?['end',0]:['move',step];}
 const foes=v.units.filter(x=>x.side!==v.side&&!x.under);const foe=foes.find(x=>x.id!==8);for(const f of [foe,...foes].filter(Boolean))if(attackHint(v,f.pos))return ['attack',f.pos];
 const center=tiles.findIndex(t=>t.q===0&&t.r===0);const goals=foe?tiles.flatMap((t,k)=>t.ap&&distance(k,foe.pos)===1?[k]:[]):[center];const step=pathStep(v,goals);return step===null?['end',0]:['move',step];}
const fixtures=[];
try{
 await start();const suffix=randomUUID().slice(0,8),password='disposable-test-only-355';const names=[0,1,2].map(i=>'hct355_'+suffix+'_'+i);for(let i=0;i<3;i++)await req(i,'auth/register',{username:names[i],password});const w=await req(0,'worlds',{name:'HCT355 isolated season '+suffix,club:'Blue'});await req(1,'worlds/join',{invite:w.invite,club:'Red'});const root='worlds/'+w.id,season=root+'/formal-season',recruit=season+'/recruit',battle=season+'/battle',econ=root+'/economy';await req(2,season,undefined,422);await req(0,recruit,request({action:'joinTrial',confirm:true}));await req(1,recruit,request({action:'joinTrial',confirm:true}));
 async function recruitAct(side,b){const r=await req(side,recruit);return req(side,recruit,request({...b,version:r.state.version}));}
 for(let i=0;i<12;i++){const {state:r}=await req(0,recruit),side=r.nominee,hero=r.pool[0];await recruitAct(side,{action:'nominate',hero});await recruitAct(side,{action:'bid',hero,amount:30});await recruitAct(1-side,{action:'pass',hero});}
 async function act(side,b){const s=await req(side,season);return req(side,season,request({...(b.action==="openSeason"?{confirm:true}:{}),...b,version:s.version}));}
 const startCash=[];
 for(let side=0;side<2;side++){
   for(const facility of (side===0?['hall','training','forge','honors']:['hall','honors'])){
     const command=request({action:'upgrade',facility,expectedLevel:1,confirm:true});
     const before=await req(side,econ);const result=await req(side,root+'/facilities',command);
     assert.equal((await req(side,econ)).balance,before.balance-5000);
     assert.deepEqual(await req(side,root+'/facilities',command),result);
   }
   startCash[side]=(await req(side,econ)).balance/100;
 }
 const xp=new Map();
 await act(0,{action:'openSeason'});await act(1,{action:'openSeason'});let d=await req(0,season);assert.deepEqual(d.fixtures.map(f=>f.format).sort(),[1,1,3,3,3,3,5,5,5,5]);const expectedCash=[...startCash],expectedPoints=[0,0];let restarted=false;
 for(let i=0;i<11;i++){
  d=await req(0,season);const f=d.fixtures.find(x=>x.result===undefined);if(!f)break;const n=f.format;await act(0,{action:'prepare'});await act(0,{action:'ban',mapId:seasonMaps[n][0]});assert.equal((await req(1,season)).current.ban,null);await act(1,{action:'ban',mapId:seasonMaps[n][0]});
  const chosen=[];
  for(let side=0;side<2;side++){d=await req(side,season);const own=d.owned.map(h=>h.id),priority=[5,10,4,2,0,12,9,3,7,6,11,1];const roster=priority.filter(h=>own.includes(h));chosen[side]=roster.slice(0,n);await act(side,{action:'lineup',starters:chosen[side],bench:n===1?[]:roster.slice(n,n+1)});}
  for(let side=0;side<2;side++){d=await req(side,season);const positions=mapDef(d.current.mapId).tiles.flatMap((t,k)=>t.ap&&t.spawn===(side===0?'blue':'red')?[k]:[]).slice(0,n);await act(side,{action:'deploy',positions});}
  let v=await req(0,battle),steps=0,last;
  while(v.phase!=='finished'&&steps<1500){const side=v.turn-1;assert.ok(side===0||side===1);if(v.side!==side+1)v=await req(side,battle);const [action,target]=choose(v);const b=request({action,target,version:v.version,seasonNumber:v.seasonNumber,fixtureId:v.fixtureId});let r=await req(side,battle,b,null);if(r.status===422&&action!=='end'){const fallback=request({...b,action:'end',target:0});r=await req(side,battle,fallback,null);last={side,b:fallback};}else last={side,b};assert.equal(r.status,200,JSON.stringify(r.d));v=r.d;steps++;
   if(!restarted&&steps===4&&v.phase!=='finished'){const snapshot=structuredClone(v);await stop();await start();assert.deepEqual(await req(side,battle),snapshot,'restart must recover same battle');assert.deepEqual(await req(side,battle,last.b),snapshot,'retry across restart must be idempotent');cookies[side]='';await req(side,'auth/login',{username:names[side],password});assert.deepEqual(await req(side,battle),snapshot,'fresh login must recover same battle');restarted=true;}
  }
  assert.equal(v.phase,'finished',`fixture ${f.id} ${n}V${n} exceeded controlled driver cap, not a gameplay timeout`);assert.deepEqual(await req(last.side,battle,last.b),v,'final retry must not settle again');d=await req(0,season);const completed=d.fixtures.find(x=>x.id===f.id);assert.equal(completed.result,v.winner);assert.ok(completed.participants.every((list,side)=>chosen[side].every(id=>list.includes(id))));if(!f.extra){for(let side=0;side<2;side++){const idx=v.winner===0?1:v.winner===side+1?0:2;expectedCash[side]+=prize[n][idx]+3;expectedPoints[side]+=points[n][idx];}assert.deepEqual(d.points,expectedPoints);}
  assert.deepEqual(completed.facilityRewards.hall,f.extra?[0,0]:[3,3]);
  assert.deepEqual(completed.facilityRewards.honors,d.champion===null?[0,0]:[10,10]);
  const expectedXP=f.extra?[]:completed.participants.flatMap((ids,side)=>ids.filter(hero=>hero!==8).map(hero=>({hero,side,amount:20}))).sort((a,b)=>a.hero-b.hero);
  assert.deepEqual([...completed.xpAwards].sort((a,b)=>a.hero-b.hero),expectedXP);
  for(const a of expectedXP)xp.set(a.hero,(xp.get(a.hero)??0)+a.amount);
  if(n!==1)assert.equal(completed.score[v.winner-1],12);const replay=await req(0,season+`/replay?season=1&fixture=${f.id}&revision=0`);const endReplay=await req(1,season+`/replay?season=1&fixture=${f.id}&revision=${replay.maxRevision}`);assert.equal(endReplay.battle.winner,v.winner);fixtures.push({id:f.id,format:n,extra:f.extra,winner:v.winner,score:completed.score,actions:steps,map:replay.battle.mapId});console.log(`PASS fixture ${f.id} ${n}V${n}: ${v.winner}, ${steps} actions, score ${completed.score}, replay ${replay.maxRevision}`);
  for(let side=0;side<2;side++){const e=await req(side,econ);assert.equal(e.materials.fragments,Math.min(10,i+1));assert.equal(e.period,1+Math.floor(Math.min(10,i+1)/3));if(d.champion===null)assert.equal(e.balance,expectedCash[side]*100);}
 }
 d=await req(0,season);assert.equal(d.fixtures.filter(f=>!f.extra&&f.result!==undefined).length,10);assert.ok(d.champion!==null);assert.equal(d.archive.length,1);assert.equal(d.archive[0].fixtures.length,fixtures.length);assert.ok(restarted);
 for(let side=0;side<2;side++){const x=await req(side,season),e=await req(side,econ);assert.equal(e.materials.fragments,10);assert.equal(e.materials.cores,1);assert.equal(e.period,4);assert.equal(e.draft,420);const total=x.ledger.reduce((sum,l)=>sum+l.amount,0);assert.equal(e.balance,Math.round((startCash[side]+total)*100));assert.equal(x.career.clubs[side].stats.matches,10);}
 const rewards=(await db.query('SELECT kind,count(*)::int AS count FROM formal_reward_315 WHERE world_id=$1 GROUP BY kind ORDER BY kind',[w.id])).rows;assert.equal(rewards.find(r=>r.kind==='比赛奖励').count,20);assert.equal(rewards.find(r=>r.kind==='碎片').count,20);assert.equal(rewards.find(r=>r.kind==='核心').count,2);assert.equal(rewards.find(r=>r.kind==='赛季奖金').count,2);
 assert.equal(rewards.find(r=>r.kind==='总部赛事补贴').count,20);
 assert.equal(rewards.find(r=>r.kind==='荣誉殿堂赛季赞助').count,2);
 const xpRows=(await db.query('SELECT hero,sum(amount)::int AS xp FROM formal_xp_awards_352 WHERE world_id=$1 GROUP BY hero',[w.id])).rows;
 assert.deepEqual(new Map(xpRows.map(r=>[r.hero,r.xp])),xp);
 for(let side=0;side<2;side++){const {state}=await req(side,recruit);for(const h of state.signed.filter(h=>h.owner===side))assert.equal(h.experience.earned,xp.get(h.id)??0);}
 const {state:rs}=await req(0,recruit);const hero=rs.signed.find(h=>h.owner===0&&h.experience.earned>=20);
 const beforeTrain=await req(0,econ);const {equipment,...build}=hero.build;
 await recruitAct(0,{action:'train',hero:hero.id,build:{...build,level:2}});
 assert.equal((await req(0,econ)).balance,beforeTrain.balance-2850);
 const trained=(await req(0,recruit)).state.signed.find(h=>h.id===hero.id);
 assert.equal(trained.build.level,2);assert.equal(trained.experience.earned,hero.experience.earned);
 console.log('PASS facility upgrades/idempotency, actual XP, discounted training, reward uniqueness');
 const old=await req(0,recruit);await act(0,{action:'openSeason'});await act(1,{action:'openSeason'});d=await req(0,season);const next=await req(0,recruit);assert.equal(d.number,2);assert.equal(d.archive.length,1);assert.deepEqual(next.state.signed,old.state.signed);assert.deepEqual(next.state.draft,[820,820]);assert.deepEqual(d.points,[0,0]);console.log('PASS season archive, rewards, stock rotations, career, next-season asset carryover, restart/relogin');console.log('RESULT '+JSON.stringify({fixtures,champion:d.archive[0].champion,rewards}));
}finally{await stop();await db.end();}
