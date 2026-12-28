import test from 'node:test';
import assert from 'node:assert/strict';
import {benefitsForLevels,noBenefits,trainingQuote,equipmentUpgradeQuote,discountedCents} from '../src/facilityBenefits354.js';
import {loadFacilityBenefits} from '../src/facilityBenefitsDb354.js';
import {createRecruit,initialBuild,recruitPool,applyRecruit} from '../src/recruitment.js';
import {initialSeason,applySeason,settle} from '../src/season.js';
import {persistAssets} from '../src/formalAssets.js';
import {mutate} from '../src/economyApi.js';
import {itemRule,upgradeCost,sellValue,circulationPrice} from '../src/economy.js';
const max=benefitsForLevels({hall:4,training:4,forge:4,academy:4,honors:4});
const mid=benefitsForLevels({hall:2,training:2,forge:2,academy:2,honors:2});
const fixture=()=>{const s=initialSeason();s.recruit=createRecruit(12,5,7,0,0);s.recruit.phase='management';s.recruit.signed=recruitPool(12).map((id,i)=>({id,owner:i<6?0:1,price:30,build:initialBuild(id),played:0,history:[]}));return s};
const rng=(n:number)=>n-1;
test('confirmed percentage rates, original prices untouched, cents rounding',()=>{
 assert.deepEqual(max,{hall:10,training:15,forge:15,academy:30,honors:40});assert.deepEqual(mid,{hall:3,training:5,forge:5,academy:10,honors:10});
 assert.deepEqual(benefitsForLevels({hall:3,training:3,forge:3,academy:3,honors:3}),{hall:6,training:10,forge:10,academy:20,honors:25});
 assert.deepEqual(benefitsForLevels({healing:4}),noBenefits);
 const a={...initialBuild(0),level:4,route:0 as const,points:{...initialBuild(0).points,hp:1}},b={...a,level:5,route:1 as const,points:initialBuild(0).points};
 const q=trainingQuote(a,b,max);assert.equal(q.upgrade,55.25);assert.equal(q.route,35);assert.equal(q.respec,21);assert.equal(q.total,111.25);assert.equal(q.base,145);assert.equal(q.saved,33.75);assert.equal(discountedCents(101,15),86);
});
test('permanent training applies actual club discount but never client rates, no XP bypass and trial stays base',()=>{
 const s=fixture(),r=s.recruit!,h=r.signed[0],b={...h.build,level:2};
 assert.throws(()=>applyRecruit(r,0,{action:'train',hero:0,build:b},0,true,max),/经验不足/);
 h.experience={earned:20,legacy:0,upgrades:[]};
 const got=applyRecruit(r,0,{action:'train',hero:0,build:b,benefits:{training:100}},1,true,max);
 assert.equal(got.cash[0],474.5);assert.equal(got.signed[0].experience!.earned,20);assert.equal(got.signed[0].experience!.upgrades[0].upgradeCost,25.5);
 assert.equal(applyRecruit(r,0,{action:'train',hero:0,build:b},1,false,max).cash[0],470);
});
test('full season hall and honor snapshots, normal base prizes and catch-up subsidy unchanged, no retroactive reward',()=>{
 let s=fixture(),t=fixture();const act=(v:any,side:0|1,action:string,formal:boolean,benefits:any)=>applySeason(v,side,{action},0,rng,formal,benefits);
 for(const side of [0,1] as const){s=act(s,side,'openSeason',true,[max,mid]);t=act(t,side,'openSeason',false,[max,mid]);}
 assert.deepEqual(s.honorBonus,[40,10]);assert.equal(t.honorBonus,undefined);
 for(let i=0;i<10;i++){s=act(s,0,'prepare',true,[max,mid]);t=act(t,0,'prepare',false,[max,mid]);assert.deepEqual(s.current!.hallBonus,[10,3]);settle(s,1,[12,0],[[0],[6]],true);settle(t,1,[12,0],[[0],[6]],false);}
 assert.deepEqual(s.systemIncome,t.systemIncome);assert.deepEqual(s.subsidy,t.subsidy);assert.deepEqual(s.recruit!.cash.map((v,i)=>v-t.recruit!.cash[i]),[140,40]);assert.deepEqual(s.fixtures[9].facilityRewards,{hall:[10,3],honors:[40,10]});assert.equal(s.ledger.filter(x=>x.reason==='总部赛事补贴').length,20);assert.equal(s.ledger.filter(x=>x.reason==='荣誉殿堂赛季赞助').length,2);assert.throws(()=>settle(s,1,[12,0],[[0],[6]],true));
 const old=fixture();old.fixtures=[{id:1,format:3,extra:false}];old.current={fixture:1,battle:null} as any;settle(old,1,[12,0],[[0],[6]],true);assert.deepEqual(old.fixtures[0].facilityRewards,{hall:[0,0],honors:[0,0]});
});
test('tiebreak pays no hall reward, full-season honor paid only once on completion',()=>{
 let s=fixture();for(const side of [0,1] as const)s=applySeason(s,side,{action:'openSeason'},0,rng,true,[max,max]);
 for(let i=0;i<10;i++){s=applySeason(s,0,{action:'prepare'},0,rng,true,[max,max]);settle(s,0,[2,2],[[0],[6]],true);}
 assert.equal(s.champion,null);assert.equal(s.ledger.filter(x=>x.reason==='荣誉殿堂赛季赞助').length,0);s=applySeason(s,0,{action:'prepare'},0,rng,true,[max,max]);settle(s,1,[12,0],[[0],[6]],true);assert.deepEqual(s.fixtures[10].facilityRewards,{hall:[0,0],honors:[40,40]});
});
test('actual equipment payment, recorded paid strengthening and no resale arbitrage',async()=>{
 const id='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',r=itemRule('钢铁头盔'),calls:any[]=[];
 const q=async(sql:string,params:any[]=[])=>{calls.push([sql,params]);if(sql.startsWith('SELECT * FROM economy_items'))return {rows:[{id,name:r.name,unlocked:0,upgrade_paid:0}]};if(sql.startsWith('SELECT facility,level'))return {rows:[{facility:'forge',level:4}]};if(sql.startsWith('SELECT operating'))return {rows:[{operating:'500.00'}]};if(sql.startsWith('SELECT COALESCE(sum(high)'))return {rows:[{total:0}]};return {rows:[]}};
 const c:any={query:q},ctx={world:'w',club:'a',clubs:[{id:'a',name:'A',slot:1},{id:'b',name:'B',slot:2}],period:1};
 await mutate(c,ctx,{action:'upgrade',id,discount:100});const paid=equipmentUpgradeQuote(r.price,1,max);assert.equal(paid,Math.round(upgradeCost(r.price,1)*.85));assert.deepEqual(calls.find(x=>x[0].startsWith('UPDATE economy_items SET unlocked'))[1],[id,1,paid]);
 assert.deepEqual(calls.find(x=>x[0].startsWith('UPDATE wallets'))[1],['a',((50000-paid)/100).toFixed(2)]);
 assert.ok(circulationPrice(r.name,{id,name:r.name,state:'system',upgrade_paid:paid,unlocked:1})>sellValue(r.price,paid));assert.equal((await loadFacilityBenefits(c,'a')).forge,15);
});
test('new reward ledger kinds persist once in the same official transaction',async()=>{
 let s=fixture();s.fixtures=[{id:1,format:3,extra:false},{id:2,format:3,extra:false}];s=applySeason(s,0,{action:'prepare'},0,rng,true,[max,mid]);const before=structuredClone(s);settle(s,1,[12,0],[[0],[6]],true);
 const calls:any[]=[];const c:any={query:async(sql:string,p:any[])=>{calls.push([sql,p]);return {rows:[]}}};const clubs=[{id:'A',slot:1,name:'A'},{id:'B',slot:2,name:'B'}],b:any={cash:[50000,50000],draft:[600,600],held:[0,0],fragments:[0,0],cores:[0,0]};
 await persistAssets(c,'W',clubs,before,s,b,'battle');assert.deepEqual(calls.filter(x=>x[0].startsWith('INSERT INTO formal_reward')&&x[1].includes('总部赛事补贴')).map(x=>x[1]),[['W',1,1,'A','总部赛事补贴',1000],['W',1,1,'B','总部赛事补贴',300]]);
});
