import test from 'node:test';
import assert from 'node:assert/strict';
import {parseDeal,rosterAfter,mutateDeal351,bundleSchema} from '../src/bundleTrade351.js';
import {initialSeason} from '../src/season.js';
import {createRecruit,initialBuild} from '../src/recruitment.js';
const a='00000000-0000-0000-0000-000000000001',b='00000000-0000-0000-0000-000000000002',offer='00000000-0000-0000-0000-000000000003';
const bundle=(items:string[]=[],heroes:number[]=[],gold:string|number=0)=>({items,heroes,gold});
test('active buy, barter, gold and hero bundle normalized; no duplicated UUIDs, double gold or gifts',()=>{
 assert.deepEqual(parseDeal({give:bundle([],[],20.5),take:bundle([a])}).give.gold,2050);
 assert.deepEqual(parseDeal({give:bundle([a],[1],10),take:bundle([b],[2])}).take.items,[b]);
 for(const d of [{give:bundle([a,a]),take:bundle([b])},{give:bundle([a]),take:bundle([a])},{give:bundle([],[],5),take:bundle([],[],6)},{give:bundle([a]),take:bundle()},{give:bundle([], [8]),take:bundle([b])},{give:bundle([a]),take:bundle([],[],1.001)}])assert.throws(()=>parseDeal(d));
});
function fixture(){const s=initialSeason();s.recruit=createRecruit(12,5,7,0,0);s.recruit.phase='management';s.recruit.signed=[0,1,2,3,4,5,6,7,9,10,11,12].map((id,i)=>({id,owner:i<5?0:1,price:30,build:initialBuild(id),played:3,history:[]}));return s;}
test('minimum five and maximum seven roster constraint remains; battle blocks hero exchange',()=>{
 const s=fixture();assert.throws(()=>rosterAfter(s,[0],[],0),/阵容/);rosterAfter(s,[0],[5],0);rosterAfter(s,[],[5],0);s.current={} as any;assert.throws(()=>rosterAfter(s,[0],[5],0),/比赛/);
});
const clubs=[{id:'A',slot:1,name:'A'},{id:'B',slot:2,name:'B'}];
function harness(s:any=null){let row:any;const balance:Record<string,number>={A:50000,B:50000},items:Record<string,any>={[a]:{id:a,name:'钢铁头盔',unlocked:1,mod:null,owner:'A'},[b]:{id:b,name:'精钢长剑',unlocked:0,mod:null,owner:'B'}};
 const calls:string[]=[];const c:any={query:async(sql:string,p:any[]=[])=>{calls.push(sql);
 if(sql.startsWith('SELECT count'))return {rows:[{n:0}]};
 if(sql.startsWith('SELECT i.id,i.name,i.unlocked,i.mod FROM')){const i=items[p[0]];return {rows:i&&i.owner===p[2]?[{id:i.id,name:i.name,unlocked:i.unlocked,mod:i.mod}]:[]};}
 if(sql.startsWith('SELECT state FROM formal_seasons'))return {rows:s?[{state:structuredClone(s)}]:[]};
 if(sql.startsWith('INSERT INTO economy_deals')){row={id:offer,world_id:'W',proposer_id:p[2],recipient_id:p[3],give_items:p[4],take_items:p[5],give_heroes:p[6],take_heroes:p[7],give_gold:p[8],take_gold:p[9],terms:JSON.parse(p[10]),state:'open'};return {rows:[]};}
 if(sql.startsWith('SELECT * FROM economy_deals'))return {rows:row?.state==='open'?[row]:[]};
 if(sql.startsWith('SELECT id FROM economy_deals'))return {rows:row?.state==='open'&&row.id!==p[1]&&row.give_items.includes(p[0])?[row]:[]};
 if(sql.startsWith('SELECT give_heroes'))return {rows:row?.state==='open'&&row.id!==p[1]?[row]:[]};
 if(sql.startsWith('UPDATE economy_deals_351 SET state=')){if(sql.includes("WHERE id=$1"))row.state=sql.match(/state='(\w+)'/)![1];return {rows:[]};}
 if(sql.startsWith('UPDATE economy_items SET owner_id=$2 WHERE id=')){items[p[0]].owner=p[1];return {rows:[]};}
 if(sql.startsWith('UPDATE formal_seasons')){s=JSON.parse(p[1]);return {rows:[]};}
 return {rows:[]};}};
 const f={balance:async(id:string)=>balance[id],held:async(id:string)=>row?.state==='open'&&row.proposer_id===id?row.give_gold:0,change:async(id:string,delta:number)=>{balance[id]+=delta}};
 return {c,f,balance,items,calls,get row(){return row},get season(){return s},run:(club:string,body:any)=>mutateDeal351(c,{world:'W',club,clubs},body,f)};
}
test('equipment plus gold offer freezes amount, protects instance, transfers original UUID/strength and preserves total money',async()=>{
 const h=harness();await h.run('A',{action:'dealOffer',give:bundle([a],[],12.5),take:bundle([b]),confirm:true});assert.equal(await h.f.held('A'),1250);assert.equal(h.balance.A,50000);await assert.rejects(h.run('A',{action:'dealAccept',id:offer,confirm:true}),/接收者/);
 await h.run('B',{action:'dealAccept',id:offer,confirm:true});assert.equal(h.items[a].owner,'B');assert.equal(h.items[a].unlocked,1);assert.equal(h.items[b].owner,'A');assert.deepEqual(h.balance,{A:48750,B:51250});assert.equal(await h.f.held('A'),0);await assert.rejects(h.run('B',{action:'dealAccept',id:offer,confirm:true}),/结束/);
});
test('requested asset changes invalidate quote before any debit; reject/cancel releases hold',async()=>{
 const h=harness();await h.run('A',{action:'dealOffer',give:bundle([],[],25),take:bundle([b]),confirm:true});h.items[b].unlocked=1;await assert.rejects(h.run('B',{action:'dealAccept',id:offer,confirm:true}),/状态已变化/);assert.equal(h.row.state,'open');assert.equal(h.balance.A,50000);await h.run('B',{action:'dealReject',id:offer});assert.equal(await h.f.held('A'),0);
});
test('hero plus equipment trade preserves build and history; protection resets only on successful transfer',async()=>{
 const s=fixture();s.recruit!.signed[0].experience={earned:60,legacy:0,upgrades:[]};const h=harness(s);await h.run('A',{action:'dealOffer',give:bundle([a],[0]),take:bundle([b],[5]),confirm:true});await h.run('B',{action:'dealAccept',id:offer,confirm:true});const r=h.season.recruit;assert.equal(r.signed.find((h:any)=>h.id===0).owner,1);assert.equal(r.signed.find((h:any)=>h.id===0).played,0);assert.equal(r.signed.find((h:any)=>h.id===0).build.level,1);assert.deepEqual(r.signed.find((h:any)=>h.id===0).experience,{earned:60,legacy:0,upgrades:[]});assert.equal(r.signed.find((h:any)=>h.id===0).history[0].tradeId,offer);assert.equal(h.items[a].owner,'B');assert.equal(h.items[b].owner,'A');assert.ok(h.calls.some(q=>q.startsWith('UPDATE economy_items SET owner_id=$3')));assert.equal(h.season.version,1);
});
test('no eligibility shortcut for first season; schema additive',async()=>{
 const s=fixture();s.recruit!.signed[0].played=2;const h=harness(s);await assert.rejects(h.run('A',{action:'dealOffer',give:bundle([],[0]),take:bundle([],[5]),confirm:true}),/3场/);assert.match(bundleSchema,/CREATE TABLE IF NOT EXISTS/);assert.doesNotMatch(bundleSchema,/DROP|DELETE/);
});
