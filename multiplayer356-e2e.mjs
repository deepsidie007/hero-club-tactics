// Real Postgres + independent HTTP clients; this is a controlled QA driver, never a production AI club.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import pg from 'pg';
import {distance} from './dist-server/hex.js';
import {moveHint,attackHint} from './src/battleMapMath.ts';
import {mapDef,seasonMaps,wallAt,getFeature} from './dist-server/mapFeatures.js';
import {BattleConnection} from './dist-server/battleSync356.js';
const url=new URL(process.env.DATABASE_URL??'postgresql://localhost/missing');
const port=Number(process.env.HCT_E2E_PORT??5188),base='http://127.0.0.1:'+port;
if(!process.env.DATABASE_URL||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||process.env.HCT_DISPOSABLE_DB!=='1')throw Error('Explicit disposable local PostgreSQL required');
const db=new pg.Pool({connectionString:url.toString()});let server;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function start(){server=spawn(process.execPath,['dist-server/server.js'],{env:{...process.env,HCT_ENABLE_FORMAL:'1',PORT:String(port),RAILWAY_ENVIRONMENT:''},stdio:['ignore','inherit','inherit']});for(let i=0;i<60;i++){if(server.exitCode!==null)throw Error('server exited');try{if((await fetch(base+'/api/health')).ok)return}catch{}await sleep(150);}throw Error('server failed readiness');}
async function stop(){if(server&&server.exitCode===null&&server.signalCode===null){const done=once(server,'exit');server.kill('SIGTERM');await Promise.race([done,sleep(2500)]);}}
const cookies=['','',''];
async function req(side,path,b,status=200){const r=await fetch(base+'/api/'+path,{method:b?'POST':'GET',headers:{'Content-Type':'application/json',cookie:cookies[side]},...(b?{body:JSON.stringify(b)}:{})});const c=r.headers.get('set-cookie');if(c)cookies[side]=c.split(';')[0];const d=await r.json();if(status!==null)assert.equal(r.status,status,`${path}: ${JSON.stringify(d)}`);return status===null?{status:r.status,d}:d;}
const request=b=>({...b,requestId:randomUUID()});
// Find a legal first step to the nearest objective. The test intentionally cooperates rather than measuring win rates.
function pathStep(v,goals){const u=v.units.find(x=>x.id===v.actor);if(!u||!goals.length||goals.includes(u.pos))return null;const tiles=mapDef(v.mapId).tiles,occupied=new Set(v.units.filter(x=>x.id!==u.id&&!x.under).map(x=>x.pos));const target=new Set(goals);const traversable=k=>!!tiles[k]?.ap&&!wallAt(v,k)&&!occupied.has(k)&&!v.holes.some(x=>x.pos===k)&&(!tiles[k].spawn||tiles[k].spawn===(u.side===1?'blue':'red'))&&getFeature(v,k)?.kind!=='trap';const seen=new Set([u.pos]),queue=[];for(let k=0;k<tiles.length;k++)if(distance(u.pos,k)===1&&moveHint(v,k)&&traversable(k)){queue.push({k,first:k});seen.add(k);}for(let j=0;j<queue.length;j++){const {k,first}=queue[j];if(target.has(k))return first;for(let n=0;n<tiles.length;n++)if(!seen.has(n)&&distance(k,n)===1&&traversable(n)){seen.add(n);queue.push({k:n,first});}}return null;}
function choose(v){const u=v.units.find(x=>x.id===v.actor);if(!u)return ['end',0];const tiles=mapDef(v.mapId).tiles;if(v.mode!==1){if(v.side===2||u.id===8||tiles[u.pos].zone)return ['end',0];const goals=tiles.flatMap((t,k)=>t.zone?[k]:[]);const step=pathStep(v,goals);return step===null?['end',0]:['move',step];}
 const foes=v.units.filter(x=>x.side!==v.side&&!x.under);const foe=foes.find(x=>x.id!==8);for(const f of [foe,...foes].filter(Boolean))if(attackHint(v,f.pos))return ['attack',f.pos];
 const center=tiles.findIndex(t=>t.q===0&&t.r===0);const goals=foe?tiles.flatMap((t,k)=>t.ap&&distance(k,foe.pos)===1?[k]:[]):[center];const step=pathStep(v,goals);return step===null?['end',0]:['move',step];}

const evidence=[];
try{
 await start();
 for(const formal of [false,true]){
 const suffix=randomUUID().slice(0,8),password='disposable-test-only-356';
 const names=[0,1,2].map(i=>'hct356_'+suffix+'_'+i);
 cookies.fill('');
 for(let i=0;i<3;i++)await req(i,'auth/register',{username:names[i],password});
 const w=await req(0,'worlds',{name:'HCT356 isolated '+suffix,club:'Blue'});await req(1,'worlds/join',{invite:w.invite,club:'Red'});
 const season='worlds/'+w.id+(formal?'/formal-season':'/season'),recruit=season+'/recruit',battle=season+'/battle';
 await req(2,season,undefined,422);
 for(const side of [0,1])await req(side,recruit,request({action:'joinTrial',confirm:true}));
 async function recruitAct(side,b){const r=await req(side,recruit);return req(side,recruit,request({...b,version:r.state.version}));}
 for(let i=0;i<12;i++){const {state:r}=await req(0,recruit),side=r.nominee,hero=r.pool[0];await recruitAct(side,{action:'nominate',hero});await recruitAct(side,{action:'bid',hero,amount:30});await recruitAct(1-side,{action:'pass',hero});}
 async function act(side,b){const s=await req(side,season);return req(side,season,request({...(b.action==="openSeason"?{confirm:true}:{}),...b,version:s.version}));}
 await act(0,{action:"openSeason"});await act(1,{action:"openSeason"});
 async function prepare(){
  let d=await req(0,season);const f=d.fixtures.find(x=>x.result===undefined),n=f.format;
  await act(0,{action:'prepare'});await act(0,{action:'ban',mapId:seasonMaps[n][0]});assert.equal((await req(1,season)).current.ban,null);await act(1,{action:'ban',mapId:seasonMaps[n][0]});
  const priority=[5,10,4,2,0,12,9,3,7,6,11,1];
  for(let side=0;side<2;side++){d=await req(side,season);const own=d.owned.map(h=>h.id),roster=priority.filter(h=>own.includes(h));await act(side,{action:'lineup',starters:roster.slice(0,n),bench:n===1?[]:roster.slice(n,n+1)});}
  for(let side=0;side<2;side++){d=await req(side,season);const positions=mapDef(d.current.mapId).tiles.flatMap((t,k)=>t.ap&&t.spawn===(side===0?'blue':'red')?[k]:[]).slice(0,n);await act(side,{action:'deploy',positions});}
  return f;
 }
 const f=await prepare();let v=await req(0,battle),side=v.turn-1;v=await req(side,battle);
 const originalIdentity={seasonNumber:v.seasonNumber,fixtureId:v.fixtureId};assert.equal(v.version,0);
 const command=request({...originalIdentity,action:'end',target:0,version:v.version});
 const duplicates=await Promise.all(Array.from({length:32},()=>req(side,battle,command,null)));
 assert.ok(duplicates.every(r=>r.status===200&&r.d.version===v.version+1),'32 retries must commit once');
 let after=await req(0,battle);assert.equal(after.version,1);assert.equal((await req(1,battle)).version,1);
 const currentSide=after.turn-1;const different=await Promise.all(Array.from({length:16},()=>req(currentSide,battle,request({...originalIdentity,action:'end',target:0,version:after.version}),null)));
 assert.equal(different.filter(r=>r.status===200).length,1);assert.equal(different.filter(r=>r.status===422).length,15);
 v=await req(0,battle);assert.equal(v.version,2);side=v.turn-1;v=await req(side,battle);
 // Use actual client transport controller. Simulate server committing but the HTTP response not reaching UI.
 let pending=null,link,drop=true,online=true,firstBody;
 const store={read:()=>pending,write:p=>pending=p};
 const transport=async(_path,b)=>{if(!b)return req(side,_path);const resp=await req(side,battle,b);if(drop){drop=false;firstBody=structuredClone(b);throw new TypeError('simulated dropped response')}assert.deepEqual(b,firstBody);return resp};
 let client=new BattleConnection(transport,battle,originalIdentity,store,x=>link=x,()=>online);
 await client.poll();assert.equal(link.snapshot.version,2);
 await client.submit({action:'end',target:0},randomUUID(),2);assert.equal(link.link,'pending');assert.ok(pending);assert.equal((await req(1,battle)).version,3);
 online=false;client.disconnected();await client.poll();assert.ok(link.busy);
 client.stop();await stop();await start();cookies[side]='';await req(side,'auth/login',{username:names[side],password});
 online=true;client=new BattleConnection(transport,battle,originalIdentity,store,x=>link=x,()=>online);await client.poll(true);
 assert.equal(link.snapshot.version,3);assert.equal(link.link,'connected');assert.equal(pending,null);client.stop();
 await req(2,battle,undefined,422);
 v=await req(0,battle);let steps=3;
 while(v.phase!=='finished'&&steps<1500){const turn=v.turn-1;if(v.side!==turn+1)v=await req(turn,battle);const [action,target]=choose(v);let r=await req(turn,battle,request({...originalIdentity,action,target,version:v.version}),null);if(r.status===422&&action!=='end')r=await req(turn,battle,request({...originalIdentity,action:'end',target:0,version:v.version}),null);assert.equal(r.status,200,JSON.stringify(r.d));v=r.d;steps++;}
 assert.equal(v.phase,'finished');assert.equal(v.fixtureId,f.id);assert.equal(v.seasonNumber,1);
 const settled=await req(0,season);assert.equal(settled.fixtures.filter(x=>x.result!==undefined).length,1);
 const second=await prepare();const newView=await req(0,battle),newSide=newView.turn-1;
 assert.equal(newView.version,0);assert.equal(newView.fixtureId,second.id);
 await req(newSide,battle,request({...originalIdentity,action:'end',target:0,version:newView.version}),422);
 await req(newSide,battle,request({action:'end',target:0,version:newView.version}),422);
 const replayOld=await req(duplicates[0].d.side-1,battle,command);
 assert.equal(replayOld.fixtureId,second.id);assert.equal(replayOld.version,0);assert.equal((await req(1,battle)).version,0);
 await req(newSide,battle,request({seasonNumber:newView.seasonNumber,fixtureId:newView.fixtureId,action:'end',target:0,version:0}));
 assert.equal((await req(0,battle)).version,1);
 const identity={seasonNumber:newView.seasonNumber,fixtureId:newView.fixtureId};
 const query=(s)=>battle+"?"+new URLSearchParams({knownSeason:String(s.seasonNumber),knownFixture:String(s.fixtureId),knownVersion:String(s.version)});
 const full=await req(0,battle);const marker=await req(0,query(full));
 assert.deepEqual(marker,{unchanged:true,...identity,version:full.version});
 await req(2,query(full),undefined,422);
 assert.deepEqual(await req(0,query({...full,fixtureId:full.fixtureId+1})),full);
 assert.deepEqual(await req(0,query({...full,version:0})),full);
 const fullBytes=Buffer.byteLength(JSON.stringify(full)),markerBytes=Buffer.byteLength(JSON.stringify(marker));
 const seconds=Math.min(120,Math.max(0,Number(process.env.HCT_SOAK_SECONDS??0))),soakStart=performance.now(),latencies=[];let reads=0,writes=0;
 let revision=full.version,turn=full.turn-1;
 while(performance.now()-soakStart<seconds*1000){
  const known={...identity,version:revision};
  await Promise.all(Array.from({length:12},async(_,i)=>{const t=performance.now();const got=await req(i%2,query(known));latencies.push(performance.now()-t);assert.deepEqual(got,{unchanged:true,...identity,version:revision});reads++}));
  const result=await req(turn,battle,request({...identity,action:"end",target:0,version:revision}));assert.equal(result.version,revision+1);revision=result.version;turn=result.turn-1;writes++;
  await sleep(850);
 }
 latencies.sort((a,b)=>a-b);
 const soak={seconds:Math.round((performance.now()-soakStart)/1000),reads,writes,p95ms:Math.round(latencies[Math.ceil(latencies.length*.95)-1]??0),fullBytes,markerBytes};
 evidence.push({mode:formal?'formal':'trial',duplicateRequests:32,competingRequests:16,acceptedCompeting:1,firstFixture:f.id,format:f.format,completedActions:steps,staleFixtureRejected:true,responseLossAndRestartRecovered:true,conditionalRead:true,soak});
 console.log('PASS '+JSON.stringify(evidence.at(-1)));
 }
 console.log('RESULT '+JSON.stringify(evidence));
}catch(e){console.error(e);throw e;}finally{await stop();await db.end();}
