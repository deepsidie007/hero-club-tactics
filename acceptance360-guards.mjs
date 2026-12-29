// Disposable local DB only; this script creates and tombstones its own synthetic world.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import pg from 'pg';
const dburl=new URL(process.env.DATABASE_URL??'postgresql://localhost/missing');
if(!process.env.DATABASE_URL||!['127.0.0.1','localhost','[::1]'].includes(dburl.hostname)||process.env.HCT_DISPOSABLE_DB!=='1')throw Error('Disposable local PostgreSQL required');
const pool=new pg.Pool({connectionString:dburl.href}),port=5187,base='http://127.0.0.1:'+port;
const cookies=['','',''],sleep=ms=>new Promise(r=>setTimeout(r,ms));let server;
async function start(formal){server=spawn(process.execPath,['dist-server/server.js'],{env:{...process.env,PORT:String(port),RAILWAY_ENVIRONMENT:'',HCT_ENABLE_FORMAL:formal?'1':'0'},stdio:['ignore','inherit','inherit']});for(let i=0;i<60;i++){if(server.exitCode!==null)throw Error('server exited');try{if((await fetch(base+'/api/health')).ok)return}catch{}await sleep(150)}throw Error('startup timeout')}
async function stop(){if(server&&server.exitCode===null&&server.signalCode===null){const done=once(server,'exit');server.kill('SIGTERM');await Promise.race([done,sleep(2500)])}}
async function req(i,path,b,status=200){const res=await fetch(base+'/api/'+path,{method:b?'POST':'GET',headers:{'Content-Type':'application/json',cookie:cookies[i]},...(b?{body:JSON.stringify(b)}:{})});const c=res.headers.get('set-cookie');if(c)cookies[i]=c.split(';')[0];const data=await res.json();assert.equal(res.status,status,path+': '+JSON.stringify(data));return data;}
try{
 await start(true);
 const suffix=randomUUID().slice(0,8),password='disposable-guard-360';
 for(let i=0;i<3;i++)await req(i,'auth/register',{username:'guard360_'+suffix+'_'+i,password});
 const name='Guard '+suffix,w=await req(0,'worlds',{name,club:'A'});await req(1,'worlds/join',{invite:w.invite,club:'B'});await req(2,'worlds/join',{invite:w.invite,club:'C'},409);
 const root='worlds/'+w.id,season=root+'/formal-season',recruit=season+'/recruit';
 await req(2,recruit,undefined,422);await req(2,root+'/economy',undefined,422);await req(2,root+'/facilities',undefined,404);
 const spoof={action:'joinTrial',confirm:true,kind:'season',requestId:randomUUID()};
 await req(0,recruit,spoof);await req(0,season,spoof,422);
 await req(0,recruit,spoof);
 // Existing normal requests remain idempotent; unconfirmed official competition remains locked.
 await stop();await start(false);
 assert.equal((await req(0,'catalog')).formalEnabled,false);
 for(const path of [season,season+'/battle',season+'/replay'])await req(0,path,undefined,403);
 await req(0,recruit);await req(0,root+'/economy');await req(0,root+'/facilities');
 const confirm={action:'confirm',name,players:2};
 await req(2,root+'/delete',confirm,404);
 assert.equal((await req(0,root+'/delete',confirm)).status,'pending');
 assert.equal((await req(0,root+'/delete',{action:'cancel'})).status,'cancelled');
 assert.equal((await req(1,root+'/delete',confirm)).status,'pending');
 assert.equal((await req(0,root+'/delete',confirm)).status,'deleted');
 assert.ok(!(await req(0,'worlds')).some(x=>x.id===w.id));
 await req(0,root+'/economy',undefined,422);
 await req(0,recruit,undefined,422);
 await req(0,root+'/facilities',undefined,404);
 const saved=(await pool.query('SELECT w.deleted_at,(SELECT count(*)::int FROM clubs WHERE world_id=w.id) AS clubs,(SELECT count(*)::int FROM wallets WHERE club_id IN(SELECT id FROM clubs WHERE world_id=w.id)) AS wallets FROM worlds w WHERE w.id=$1',[w.id])).rows[0];
 assert.ok(saved.deleted_at);assert.equal(saved.clubs,2);assert.equal(saved.wallets,2);
 console.log('RESULT '+JSON.stringify({outsiderRejected:true,thirdClubRejected:true,crossEndpointRequestConflict:true,formalLocked:true,permanentManagementAvailable:true,twoPartyDeletion:true,tombstonePreservesWallets:true}));
}finally{await stop();await pool.end()}
