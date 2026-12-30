// Execute only against a disposable local server/DB with HCT_ENABLE_FORMAL=1.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mapDef,seasonMaps} from './dist-server/mapFeatures.js';
const base=process.env.HCT_TEST_URL??'http://127.0.0.1:3000';
if(!['127.0.0.1','localhost','::1'].includes(new URL(base).hostname)||process.env.HCT_DISPOSABLE_DB!=='1')throw Error('Requires explicit disposable local database confirmation');
const cookies=['','',''];
async function api(side,path,body,status=200){const r=await fetch(base+'/api/'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',cookie:cookies[side]},...(body?{body:JSON.stringify(body)}:{})});const cookie=r.headers.get('set-cookie');if(cookie)cookies[side]=cookie.split(';')[0];const d=await r.json();assert.equal(r.status,status,JSON.stringify(d));return d;}
const suffix=randomUUID().slice(0,8),password='temporary-test-pass-315';
for(let i=0;i<3;i++)await api(i,'auth/register',{username:'hct315_'+suffix+'_'+i,password});
const w=await api(0,'worlds',{name:'Disposable test '+suffix,club:'Blue'});await api(1,'worlds/join',{invite:w.invite,club:'Red'});
const path='worlds/'+w.id+'/formal-season',rpath=path+'/recruit';
const request=(b)=>({...b,requestId:randomUUID()});
await api(2,path,undefined,422);await api(0,rpath,request({action:'joinTrial',confirm:true}));let data=await api(1,rpath,request({action:'joinTrial',confirm:true}));assert.equal(data.state.pool.length,12);
const recruit=async(side,b)=>{const d=await api(side,rpath);return api(side,rpath,request({...b,version:d.state.version}));};
for(let i=0;i<12;i++){const {state:s}=await api(0,rpath);const side=s.nominee,hero=s.pool[0];await recruit(side,{action:'nominate',hero});await recruit(side,{action:'bid',hero,amount:30});data=await recruit(1-side,{action:'pass',hero});}
assert.equal(data.state.phase,'management');assert.deepEqual(data.state.draft,[420,420]);const economy0=await api(0,'worlds/'+w.id+'/economy');assert.equal(economy0.draft,420);assert.equal(economy0.balance,50000);assert.equal((await api(0,'worlds/'+w.id+'/season/recruit')).state,null);
const action=async(side,b)=>{const d=await api(side,path);return api(side,path,request({...(b.action==="openSeason"?{confirm:true}:{}),...b,version:d.version}));};
await action(0,{action:'openSeason'});await action(1,{action:'openSeason'});let d=await action(0,{action:'prepare'});const f=d.fixtures[0],format=f.format;await action(0,{action:'ban',mapId:seasonMaps[format][0]});assert.equal((await api(1,path)).current.ban,null);await action(1,{action:'ban',mapId:seasonMaps[format][0]});
for(let i=0;i<2;i++){d=await api(i,path);await action(i,{action:'lineup',starters:d.owned.slice(0,format).map(h=>h.id),bench:[]});}
for(let i=0;i<2;i++){d=await api(i,path);const positions=mapDef(d.current.mapId).tiles.flatMap((t,k)=>t.spawn===(i===0?'blue':'red')&&t.ap?[k]:[]).slice(0,format);await action(i,{action:'deploy',positions});}
const bpath=path+'/battle';let b=await api(0,bpath);const turn=b.turn-1;if(turn!==0)b=await api(turn,bpath);assert.equal(b.fixtureId,f.id);const command=request({action:'end',target:0,version:b.version,seasonNumber:b.seasonNumber,fixtureId:b.fixtureId});await api(turn,bpath,{...command,fixtureId:f.id+1},422);const result=await api(turn,bpath,command);const retry=await api(turn,bpath,command);assert.equal(result.version,retry.version);const recovered=await api(turn,bpath);assert.equal(recovered.version,result.version);console.log('PASS: isolated accounts, 12 hero draft, real wallet, secret ban, deployment, stale command rejection, idempotency, reconnect GET');
