// Disposable PostgreSQL + local HTTP integration. Only the newly created test world is seeded.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {templates} from './dist-server/equipment.js';
const base=new URL(process.env.HCT_TEST_URL??'http://127.0.0.1:3000');
const dburl=new URL(process.env.DATABASE_URL??'postgresql://localhost/missing');
const local=u=>['127.0.0.1','localhost','[::1]'].includes(u.hostname);
if(!local(base)||!local(dburl)||process.env.HCT_DISPOSABLE_DB!=='1'||!process.env.DATABASE_URL)throw Error('Explicit disposable local database and server required');
const db=new pg.Pool({connectionString:dburl.toString()});
const cookies=['',''];
async function api(i,path,b,expected=200){const r=await fetch(new URL('/api/'+path,base),{method:b?'POST':'GET',headers:{'Content-Type':'application/json',cookie:cookies[i]},...(b?{body:JSON.stringify(b)}:{})});const c=r.headers.get('set-cookie');if(c)cookies[i]=c.split(';')[0];const data=await r.json();assert.equal(r.status,expected,JSON.stringify(data));return data;}
const req=b=>({...b,requestId:randomUUID()});
try{
 const suffix=randomUUID().slice(0,8);for(let i=0;i<2;i++)await api(i,'auth/register',{username:'hct316_'+suffix+'_'+i,password:'test-only-316-password'});
 const w=await api(0,'worlds',{name:'HCT316 disposable '+suffix,club:'Blue'});await api(1,'worlds/join',{invite:w.invite,club:'Red'});
 const path='worlds/'+w.id+'/formal-season/recruit',econ='worlds/'+w.id+'/economy';
 const recruit=async(i,b,status=200)=>{const d=await api(i,path);return api(i,path,req({...b,version:d.state.version}),status);};
 await api(0,path,req({action:'joinTrial',confirm:true}));await api(1,path,req({action:'joinTrial',confirm:true}));
 for(let i=0;i<12;i++){const {state:s}=await api(0,path);const side=s.nominee,hero=s.pool[0];await recruit(side,{action:'nominate',hero});await recruit(side,{action:'bid',hero,amount:30});await recruit(1-side,{action:'pass',hero});}
 let d=await api(0,path);const first=d.state.signed.find(h=>h.owner===0).id,second=d.state.signed.find(h=>h.owner===1).id;
 await recruit(0,{action:'offer',hero:first,requestedHero:second,price:0,hours:24},422);
 // Fixture setup: emulate already protected players, not a substitute for three real matches.
 const client=await db.connect();try{await client.query('BEGIN');const row=(await client.query('SELECT id FROM worlds WHERE id=$1 AND name=$2 FOR UPDATE',[w.id,'HCT316 disposable '+suffix])).rows[0];assert.ok(row,'API and database must reference the newly created test world');const state=(await client.query('SELECT state FROM formal_seasons_315 WHERE world_id=$1',[w.id])).rows[0].state;for(const h of state.recruit.signed)if([first,second].includes(h.id))h.played=3;state.version++;state.recruit.version++;await client.query('UPDATE formal_seasons_315 SET state=$2 WHERE world_id=$1',[w.id,JSON.stringify(state)]);await client.query('UPDATE formal_heroes_315 SET played=3 WHERE world_id=$1 AND hero=ANY($2::integer[])',[w.id,[first,second]]);await client.query('COMMIT');}catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
 const item=templates.find(t=>t[0]==='头盔'&&t[2]==='制式');assert.ok(item);const items=[];
 for(const i of [0,1]){const result=await api(i,econ,req({action:'buy',name:item[1]}));const id=result.items.find(x=>x.name===item[1]).id;items.push(id);await recruit(i,{action:'equip',hero:i===0?first:second,slots:{[item[0]]:{id,level:0}}});}
 const wallets=[await api(0,econ),await api(1,econ)];d=await recruit(0,{action:'offer',hero:first,requestedHero:second,price:20,cashPayer:1,hours:24});const initial=d.state.offers.at(-1);d=await recruit(1,{action:'counter',offerId:initial.id,price:25,cashPayer:1,hours:24});const counter=d.state.offers.at(-1);const version=d.state.version;
 // Same request concurrently: exactly one state transition, both replies successful.
 const acceptance=req({action:'accept',offerId:counter.id,version,confirm:true});await Promise.all([api(0,path,acceptance),api(0,path,acceptance)]);
 d=await api(0,path);assert.equal(d.state.signed.find(h=>h.id===first).owner,1);assert.equal(d.state.signed.find(h=>h.id===second).owner,0);assert.equal(d.state.signed.find(h=>h.id===second).played,0);assert.equal(d.state.offers.find(o=>o.id===counter.id).state,'sold');assert.equal(d.career.heroes[first].history.length,2);
 for(const [i,other] of [[0,1],[1,0]]){const wallet=await api(i,econ);assert.equal(wallet.balance,wallets[i].balance+(i===0?2500:-2500));assert.equal(wallet.draft,wallets[i].draft);assert.ok(wallet.items.some(x=>x.id===items[other]&&x.equipped_hero===(i===0?second:first)));assert.ok(!wallet.items.some(x=>x.id===items[i]));}
 await recruit(0,{action:'offer',hero:second,requestedHero:first,price:0,hours:24},422);console.log('PASS: real PostgreSQL, dual authenticated clubs, protection rejection, bound gear, counteroffer, concurrent replay, exact wallet and ownership changes');
}finally{await db.end();}
