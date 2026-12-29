import test from 'node:test';
import assert from 'node:assert/strict';
import {BattleConnection,HttpError,requireBattleScope,retrySeasonRequest,type BattleSyncState} from '../src/battleSync356.js';
const scope={seasonNumber:2,fixtureId:4};
const snapshot=(version:number,extra:object={})=>({...scope,version,units:[],...extra});
function harness(api:(path:string,body?:any)=>Promise<any>,existing:any=null){
 let saved=existing,online=true,last:BattleSyncState|undefined;
 const store={read:()=>saved,write:(v:any)=>{saved=v}};
 const c=new BattleConnection(api,'worlds/test/season/battle',scope,store,s=>{last=s},()=>online);
 return {c,store,get last(){return last!},get saved(){return saved},online:(v:boolean)=>{online=v}};
}
test('missing or stale season/fixture rejected for either league; revision alone is insufficient',()=>{
 assert.doesNotThrow(()=>requireBattleScope(scope,2,4));
 for(const value of [{},{...scope,seasonNumber:1},{...scope,fixtureId:3},{...scope,fixtureId:"4"}])assert.throws(()=>requireBattleScope(value,2,4),/赛事编号/);
 assert.throws(()=>requireBattleScope(scope,2,undefined));
});
test('lost response retains one immutable request, reconnect replays same ID, no duplicate mutation',async()=>{
 let revision=5;const seen=new Map();const submitted:any[]=[];
 const h=harness(async(_p,b)=>{if(!b)return snapshot(revision);submitted.push(structuredClone(b));if(!seen.has(b.requestId)){seen.set(b.requestId,b);revision++;throw new TypeError('response lost')}return snapshot(revision)});
 await h.c.poll();assert.equal(h.last.link,'connected');
 const route=[12,13];const first=h.c.submit({action:'move',movePath:route,target:13},'id1',5);route.push(99);
 assert.equal(await h.c.submit({action:'end'},'id2',5),false);await first;
 assert.equal(h.last.link,'pending');assert.equal(h.saved.requestId,'id1');assert.deepEqual(h.saved.movePath,[12,13]);
 h.online(false);h.c.disconnected();await h.c.poll();assert.equal(submitted.length,1);
 h.online(true);await h.c.poll(true);assert.equal(h.last.link,'connected');assert.equal(h.last.snapshot.version,6);assert.equal(h.saved,null);
 assert.deepEqual(submitted[0],submitted[1]);assert.equal(revision,6);
});
test('page remount reconciles stored command; 422 rolls back and waits for authoritative GET',async()=>{
 let sent:any=null;const pending={...scope,action:'end',requestId:'same',version:3,target:0};
 const h=harness(async(_p,b)=>{if(b){sent=b;throw new HttpError(422,'状态已刷新')}return snapshot(4)},pending);
 await h.c.poll();assert.deepEqual(sent,pending);assert.equal(h.saved,null);assert.equal(h.last.link,'recovering');assert.ok(h.last.busy);
 await h.c.poll();assert.equal(h.last.snapshot.version,4);assert.equal(h.last.busy,false);
 assert.equal(await h.c.submit({action:'end'},'stale',3),false);
});
test('overlapping poll is single-flight and delayed response cannot overwrite confirmed action',async()=>{
 let count=0;let release:(v:any)=>void=()=>{};
 const h=harness(async(_p,b)=>{if(b)return snapshot(8);count++;return count===1?snapshot(7):new Promise(r=>{release=r})});
 await h.c.poll();const old=h.c.poll();await h.c.poll();assert.equal(count,2);
 assert.equal(await h.c.submit({action:'end'},'ok',7),true);release(snapshot(7));await old;
 assert.equal(h.last.snapshot.version,8);
});
test('new fixture cannot replace old battlefield, even when its version is higher or reset',async()=>{
 let next=snapshot(10);const h=harness(async()=>next);await h.c.poll();next=snapshot(100,{fixtureId:5});await h.c.poll();
 assert.equal(h.last.link,'ended');assert.equal(h.last.snapshot.fixtureId,4);assert.equal(await h.c.submit({action:'end'},'old',10),false);
});
test('terminal snapshot stays terminal, no stale read can reopen it; access error stops automatic retries',async()=>{
 let next:any=snapshot(10,{phase:'finished',winner:1});let reads=0;
 const h=harness(async()=>{reads++;if(next instanceof Error)throw next;return next});
 await h.c.poll();next=snapshot(11);await h.c.poll();assert.equal(h.last.snapshot.phase,'finished');assert.equal(await h.c.submit({action:'end'},'id',10),false);
 next=new HttpError(401,'请登录');await h.c.poll();assert.equal(h.last.link,'auth');await h.c.poll();assert.equal(reads,3);
 next=snapshot(10,{phase:'finished',winner:1});await h.c.poll(true);assert.equal(h.last.link,'connected');
});
test('prep retries only a transport failure with original request; explicit rejection not retried',async()=>{
 const command={requestId:'original',version:3,action:'ban',mapId:'duel'};const requests:any[]=[];
 await retrySeasonRequest(async(_p,b)=>{requests.push(b);if(requests.length===1)throw new TypeError('network');return {}},'season',command);assert.deepEqual(requests,[command,command]);
 let n=0;await assert.rejects(()=>retrySeasonRequest(async()=>{n++;throw new HttpError(422,'stale')},'season',command));assert.equal(n,1);
});

test("359 conditional read preserves snapshot and does not notify on stable revision; forced recovery reads full",async()=>{
 let n=0,paths:string[]=[],next:any=snapshot(7),last:any;
 const c=new BattleConnection(async p=>{paths.push(p);return next},'battle',scope,{read:()=>null,write:()=>{}},s=>{n++;last=s});
 await c.poll();const first=last.snapshot;next={...scope,version:7,unchanged:true};await c.poll();
 assert.equal(n,1);assert.equal(last.snapshot,first);assert.match(paths[1],/knownSeason=2&knownFixture=4&knownVersion=7/);
 next={...scope,version:8,unchanged:true};await c.poll();assert.equal(last.link,"recovering");assert.equal(last.snapshot,first);
 next=snapshot(8);await c.poll();assert.equal(paths.at(-1),"battle");assert.equal(last.snapshot.version,8);
 await c.poll(true);assert.equal(paths.at(-1),"battle");
});

test("360 a malformed or non-advancing POST response cannot lose the original pending request",async()=>{
 const bodies:any[]=[];let n=0;
 const h=harness(async(_path,b)=>{if(!b)return snapshot(5);bodies.push(structuredClone(b));
  return [undefined,{unexpected:true},snapshot(5),{...scope,version:6},{...scope,version:5,unchanged:true},snapshot(6)][n++];
 });
 await h.c.poll();assert.equal(await h.c.submit({action:"end"},"keep-id",5),false);
 for(let i=0;i<4;i++){assert.equal(h.saved.requestId,"keep-id");assert.equal(h.last.link,"pending");await h.c.poll(true)}
 assert.equal(h.saved.requestId,"keep-id");await h.c.poll(true);
 assert.equal(h.saved,null);assert.equal(h.last.snapshot.version,6);assert.equal(h.last.link,"connected");
 assert.equal(bodies.length,6);for(const b of bodies)assert.deepEqual(b,bodies[0]);
});
test("360 malformed GET stays recoverable, explicit null and new valid fixture end the old battle",async()=>{
 let next:any=snapshot(1);const h=harness(async()=>next);await h.c.poll();
 next={seasonNumber:2,fixtureId:4};await h.c.poll();assert.equal(h.last.link,"recovering");assert.equal(h.last.snapshot.version,1);
 next=null;await h.c.poll(true);assert.equal(h.last.link,"ended");
});
