import test from 'node:test';
import assert from 'node:assert/strict';
import {permanentFacilitySnapshot,permanentUpgrade} from '../src/facility353.js';
import {permanentFacilityApi,permanentFacilitySchema} from '../src/facilityApi353.js';
import {facilityIds,facilityTrialSnapshot} from '../src/facilityTrial344.js';
import {permanentResearchReport,permanentResearchNodes,type PermanentResearchData} from '../src/facilityResearch353.js';
import {clubOverview} from '../src/clubOverview.js';
test('permanent buildings use real available balance, no test credit, no multi-level skips',()=>{
 const s=permanentFacilitySnapshot({},[],50000,3000);assert.equal(s.wallet.available,47000);assert.equal(s.spent,0);assert.equal(permanentUpgrade(s,'training',1).ok,true);
 assert.deepEqual(permanentUpgrade(s,'training',1),{ok:true,from:1,to:2,cost:50,balance:45000});
 assert.equal(permanentUpgrade(s,'training',2).ok,false);assert.equal(permanentUpgrade(permanentFacilitySnapshot({},[],50000,46000),'training',1).ok,false);
 assert.equal(permanentUpgrade(permanentFacilitySnapshot({training:4},[],50000),'training',4).ok,false);assert.equal(permanentUpgrade(permanentFacilitySnapshot(),'training',1).ok,false);
});
test('24 permanent research tools gate on actual permanent level, never test or preview; XP and budget use own heroes',()=>{
 const d:PermanentResearchData={facilityTest:facilityTrialSnapshot({training:4,hall:4}),facilityPermanent:permanentFacilitySnapshot({training:1},[],50000,3000),permanent:{exists:true,phase:'待开赛',heroes:[{id:0,level:2}],growth:[{id:0,level:2,total:20,earned:20,legacy:0,maxLevel:2,nextXP:60,missing:40,progress:0,nextCost:40}]},formalEnabled:false};
 assert.ok(permanentResearchReport('training',1,d));assert.equal(permanentResearchReport('training',2,d),null);assert.equal(permanentResearchReport('hall',4,d),null);
 d.facilityPermanent=permanentFacilitySnapshot(Object.fromEntries(facilityIds.map(id=>[id,4])),[],50000,3000);
 const before=JSON.stringify(d);for(const id of facilityIds){assert.equal(permanentResearchNodes[id].length,4);for(const level of [1,2,3,4] as const)assert.ok(permanentResearchReport(id,level,d))}
 const r=permanentResearchReport('training',3,d,{hero:0,level:4})!;assert.equal(r.facts.find(f=>f.label==='经验缺口')?.value,'100 XP');assert.equal(r.facts.find(f=>f.label==='升级金币')?.value,'76.5 G');assert.equal(r.facts.find(f=>f.label==='预计还需出场')?.value,'5 场');assert.match(permanentResearchReport('honors',1,d)!.note!,/测试赛不计入/);assert.equal(JSON.stringify(d),before);
});
test('legacy test levels never become permanent levels',()=>{
 const row={name:'W',club:'A',slot:1,players:2,operating:'500.00',frozen:0,draft:600,items:0,listed:0,fragments:0,cores:0,facility_levels:{hall:4},facility_history:[]};
 const v=clubOverview(row,false);assert.equal(v.facilityTest.levels.hall,4);assert.equal(v.facilityPermanent.levels.hall,1);assert.equal(v.facilityPermanent.wallet.balance,50000);
});
test('authenticated, confirmed, idempotent real debit and ledger; stale or frozen funds reject',async()=>{
 let operating='500.00',frozen=3000,levels:any={},history:any[]=[],requests:any={},calls:string[]=[],member=true,login=true,status=200,body:any;
 const q=async(sql:string,args:any[]=[])=>{
  calls.push(sql);
  if(sql.startsWith('SELECT id FROM worlds'))return {rows:[{id:'W'}]};
  if(sql.startsWith('SELECT c.id'))return {rows:member?[{id:'A',operating,frozen,permanent_facility_levels:{...levels},permanent_facility_history:[...history]}]:[]};
  if(sql.startsWith('SELECT facility,from_level'))return {rows:requests[args[1]]?[requests[args[1]]]:[]};
  if(sql.startsWith('UPDATE wallets'))operating=args[1];
  if(sql.startsWith('INSERT INTO facility_levels'))levels[args[1]]=args[2];
  if(sql.startsWith('INSERT INTO facility_upgrades')){requests[args[1]]={facility:args[2],from_level:args[3]};history.unshift({facility:args[2],from:args[3],to:args[3]+1,cost:args[4],at:'now'})}
  if(sql.startsWith('INSERT INTO economy_ledger'))assert.deepEqual(args.slice(2),['建筑升级','俱乐部总部 Lv.1 → Lv.2',-5000,45000]);
  return {rows:[]};
 };
 const db:any={query:q,connect:async()=>({query:q,release(){}})},api=permanentFacilityApi(db,async()=>login?{id:'U'}:null);
 const res:any={status(n:number){status=n;return this},json(d:any){body=d;return this}},id='12345678-1234-1234-1234-123456789012',requestId='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
 const call=async(method:string,patch:any={})=>{status=200;await api({method,params:{id},body:{action:'upgrade',confirm:true,facility:'hall',expectedLevel:1,requestId,...patch}} as any,res);return status};
 login=false;assert.equal(await call('GET'),401);login=true;assert.equal(await call('GET'),200);assert.equal(body.levels.hall,1);
 assert.equal(await call('POST',{confirm:false}),400);assert.equal(await call('POST'),200);assert.equal(operating,'450.00');assert.equal(body.wallet.available,42000);assert.equal(body.levels.hall,2);
 assert.equal(await call('POST'),200);assert.equal(history.length,1);assert.equal(await call('POST',{facility:'forge'}),409);
 assert.equal(await call('POST',{requestId:id}),409);frozen=44000;assert.equal(await call('POST',{requestId:id,facility:'forge'}),409);member=false;assert.equal(await call('POST',{requestId:id}),404);
 assert.equal(calls.filter(x=>x.startsWith('UPDATE wallets')).length,1);assert.equal(calls.filter(x=>x.startsWith('INSERT INTO economy_ledger')).length,1);assert.match(permanentFacilitySchema,/UNIQUE\(club_id,facility,from_level\)/);assert.doesNotMatch(permanentFacilitySchema,/DROP|DELETE/);assert.ok(!calls.some(x=>x.includes('facility_test_')));
});
