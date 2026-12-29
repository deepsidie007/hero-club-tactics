// Real HTTP + isolated PostgreSQL. Never targets production; only creates synthetic worlds.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import pg from 'pg';
const url=new URL(process.env.DATABASE_URL??'postgresql://localhost/missing');
if(!process.env.DATABASE_URL||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||process.env.HCT_DISPOSABLE_DB!=='1')throw Error('Disposable local PostgreSQL required');
const port=5192,base='http://127.0.0.1:'+port,pool=new pg.Pool({connectionString:url.href}),cookies=['','',''],sleep=ms=>new Promise(r=>setTimeout(r,ms));
let server;
async function start(){server=spawn(process.execPath,['dist-server/server.js'],{env:{...process.env,HCT_ENABLE_FORMAL:'0',PORT:String(port),RAILWAY_ENVIRONMENT:''},stdio:['ignore','inherit','inherit']});for(let i=0;i<100;i++){if(server.exitCode!==null)throw Error('server exited');try{if((await fetch(base+'/api/health')).ok)return}catch{}await sleep(100)}throw Error('readiness timeout')}
async function stop(){if(server&&server.exitCode===null&&server.signalCode===null){const done=once(server,'exit');server.kill('SIGTERM');await Promise.race([done,sleep(2500)])}}
async function req(side,path,b,status=200){const r=await fetch(base+'/api/'+path,{method:b===undefined?'GET':'POST',headers:{'Content-Type':'application/json',cookie:cookies[side]},...(b===undefined?{}:{body:JSON.stringify(b)})});const c=r.headers.get('set-cookie');if(c)cookies[side]=c.split(';')[0];const d=await r.json();if(status!==null)assert.equal(r.status,status,path+': '+JSON.stringify(d));return status===null?{status:r.status,d}:d}
const op=b=>({...b,requestId:randomUUID()});
async function snapshot(w){
 const result={};for(const table of ['clubs','economy_worlds','economy_stock','economy_items','economy_auctions','economy_listings','economy_ledger','economy_deals_351','formal_seasons_315','formal_heroes_315','formal_gear_315','formal_reward_315','formal_events_315','formal_xp_awards_352','season_trials_314','season_trial_events_314']){
  result[table]=(await pool.query('SELECT to_jsonb(t) AS entry FROM '+table+' t WHERE world_id=$1 ORDER BY to_jsonb(t)::text',[w])).rows;
 }
 for(const table of ['wallets','economy_materials','economy_requests','formal_requests_315','season_trial_requests_314','facility_levels_353','facility_upgrades_353','club_tactics_366','club_identity_368']){
  result[table]=(await pool.query('SELECT to_jsonb(t) AS entry FROM '+table+' t WHERE club_id IN(SELECT id FROM clubs WHERE world_id=$1) ORDER BY to_jsonb(t)::text',[w])).rows;
 }
 return result;
}
try{
 await start();const suffix=randomUUID().slice(0,8),names=[0,1,2].map(i=>'qa369_'+suffix+'_'+i),password='local-disposable-369';for(let i=0;i<3;i++)await req(i,'auth/register',{username:names[i],password});
 const name='Shared archive '+suffix,w=await req(0,'worlds',{name,club:'Blue'});
 await req(1,'worlds/join',{invite:w.invite,club:'Red'});const root='worlds/'+w.id,econ=root+'/economy';
 const a=await req(0,econ),b=await req(1,econ);assert.ok(a.auctions.length);
 // Different request IDs compete for one unique item. Exactly one winner.
 const purchases=await Promise.all([req(0,econ,op({action:'buy',name:'钢铁头盔'}),null),req(1,econ,op({action:'buy',name:'钢铁头盔'}),null)]);assert.deepEqual(purchases.map(x=>x.status).sort(),[200,422]);
 const winner=purchases.findIndex(x=>x.status===200),item=purchases[winner].d.items.find(x=>x.name==='钢铁头盔');assert.ok(item);
 const auction=(await req(0,econ)).auctions.find(x=>x.state==='open'),bid=op({action:'bid',id:auction.id,amount:auction.base/100});
 const bids=await Promise.all(Array.from({length:12},()=>req(0,econ,bid)));assert.ok(bids.every(x=>x.frozen===auction.base));assert.equal((await req(0,econ)).balance,a.balance-(winner===0?2500:0));
 const offer=op({action:'dealOffer',give:{items:[item.id],heroes:[],gold:0},take:{items:[],heroes:[],gold:12.5},confirm:true});
 const offered=await req(winner,econ,offer),deal=offered.deals.offers.find(x=>x.state==='open');
 const accept=op({action:'dealAccept',id:deal.id,confirm:true}),pre=[await req(0,econ),await req(1,econ)];
 const accepts=await Promise.all(Array.from({length:12},()=>req(1-winner,econ,accept)));assert.ok(accepts.every(x=>x.items.some(y=>y.id===item.id)));
 const post=[await req(0,econ),await req(1,econ)];assert.equal(post[winner].balance,pre[winner].balance+1250);assert.equal(post[1-winner].balance,pre[1-winner].balance-1250);assert.equal(post[0].draft,pre[0].draft);
 const upgrade=op({action:'upgrade',facility:'hall',expectedLevel:1,confirm:true});
 await Promise.all(Array.from({length:8},()=>req(0,root+'/facilities',upgrade)));
 assert.equal((await req(0,econ)).balance,post[0].balance-5000);
 await req(0,root+'/season/recruit',op({action:'joinTrial',confirm:true}));await req(1,root+'/season/recruit',op({action:'joinTrial',confirm:true}));
 await req(0,root+'/formal-season/recruit',op({action:'joinTrial',confirm:true}));await req(1,root+'/formal-season/recruit',op({action:'joinTrial',confirm:true}));
 const i=await req(0,root+'/identity');await req(0,root+'/identity',{action:'identity',version:i.version,name:'Blue renamed',theme:'azure',emblem:'weapon'});
 // Use actual stored state even if identity variant rejected; verify all asset tables unchanged on recovery.
 const before=await snapshot(w.id);assert.equal(before.economy_items.filter(x=>x.entry.name==='钢铁头盔').length,1);
 const del={action:'confirm',name,players:2,revision:0};
 assert.equal((await req(0,root+'/delete',del)).status,'pending');assert.equal((await req(1,root+'/delete',del)).status,'deleted');
 assert.ok(!(await req(0,'worlds')).some(x=>x.id===w.id));await req(0,econ,undefined,422);
 assert.ok(!(await req(2,'worlds/archived')).some(x=>x.id===w.id));
 const archived=(await req(0,'worlds/archived')).find(x=>x.id===w.id);assert.equal(archived.revision,1);
 const restore={action:'confirm',name,players:2,revision:1};await req(2,root+'/restore',restore,404);await req(0,root+'/restore',{...restore,name:'wrong'},409);
 assert.equal((await req(0,root+'/restore',restore)).status,'pending');
 assert.equal((await req(0,root+'/restore',restore)).status,'pending');
 assert.equal((await req(0,root+'/restore',{action:'cancel',revision:1})).status,'cancelled');
 assert.equal((await req(1,root+'/restore',restore)).status,'pending');
 await pool.query("UPDATE world_restore_votes_369 SET expires_at=now()-interval '1 second' WHERE world_id=$1",[w.id]);
 assert.equal((await req(0,root+'/restore',restore)).status,'pending');
 await stop();await start();cookies[1]='';await req(1,'auth/login',{username:names[1],password});
 const simultaneous=await Promise.all(Array.from({length:8},()=>req(1,root+'/restore',restore)));assert.ok(simultaneous.every(x=>x.status==='restored'));
 assert.deepEqual(await snapshot(w.id),before,'restore must not mutate asset rows');
 for(const side of [0,1]){const active=(await req(side,'worlds')).find(x=>x.id===w.id);assert.equal(active.revision,2);assert.ok(!(await req(side,'worlds/archived')).some(x=>x.id===w.id))}
 await req(0,root+'/delete',del,409);await req(0,root+'/delete',{action:'confirm',name,players:2},409);
 const del2={...del,revision:2};await req(0,root+'/delete',del2);await req(1,root+'/delete',del2);await req(0,root+'/restore',restore,409);
 const next={...restore,revision:3};await req(0,root+'/restore',next);await req(1,root+'/restore',next);assert.deepEqual(await snapshot(w.id),before);
 const soloName='Solo archive '+suffix,solo=await req(0,'worlds',{name:soloName,club:'Solo'}),sr='worlds/'+solo.id;
 await req(0,sr+'/delete',{action:'confirm',name:soloName,players:1,revision:0});const soloRestore={action:'confirm',name:soloName,players:1,revision:1};
 assert.equal((await req(0,sr+'/restore',soloRestore)).status,'restored');await req(0,sr+'/restore',soloRestore);
 assert.equal((await req(0,'worlds')).find(x=>x.id===solo.id).revision,2);
 assert.equal((await req(0,'catalog')).formalEnabled,false);
 console.log('RESULT '+JSON.stringify({uniqueRace:purchases.map(x=>x.status),auctionRetries:bids.length,tradeRetries:accepts.length,facilityRetries:8,archiveRestoreRetries:simultaneous.length,assetTables:Object.keys(before).length,exactAssetEquality:true,staleRevisionRejected:true,thirdPartyRejected:true,expiryAndWithdrawal:true,soloRecovery:true,restartRecovery:true,formalLocked:true}));
}finally{await stop();await pool.end()}
