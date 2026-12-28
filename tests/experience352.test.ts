import test from 'node:test';
import assert from 'node:assert/strict';
import {initialSeason,settle,applySeason,seasonView} from '../src/season.js';
import {createRecruit,initialBuild,recruitPool,applyRecruit} from '../src/recruitment.js';
import {XP_THRESHOLDS,experienceOf,experienceProgress,xpTotal} from '../src/experience352.js';
import {persistAssets,formalSchema} from '../src/formalAssets.js';
const fixture=()=>{const s=initialSeason();s.recruit=createRecruit(12,5,7,0,0);s.recruit.phase='management';s.recruit.signed=recruitPool(12).map((id,i)=>({id,owner:i<6?0:1,price:30,build:initialBuild(id),played:0,history:[]}));s.fixtures=[{id:1,format:3,extra:false},{id:2,format:3,extra:false}];s.current={fixture:1,battle:null} as any;return s;};
test('formal XP awarded once to actual participants, including entered reserves, never idle heroes or summons',()=>{
 const s=fixture();settle(s,1,[12,4],[[0,1,2,3,3,8,6],[6,7,9]],true);
 assert.deepEqual(s.fixtures[0].xpAwards?.map(x=>x.hero),[0,1,2,3,6,7,9]);assert.ok(s.fixtures[0].xpAwards?.every(x=>x.amount===20));assert.equal(xpTotal(s.recruit!.signed[4]),0);assert.equal(xpTotal(s.recruit!.signed[0]),20);assert.equal(xpTotal(s.recruit!.signed[6]),20);assert.throws(()=>settle(s,1,[12,4],[[0],[6]],true));assert.equal(xpTotal(s.recruit!.signed[0]),20);
 s.current={fixture:2,battle:null} as any;settle(s,0,[2,2],[[0],[6]],true);assert.equal(xpTotal(s.recruit!.signed[0]),40);assert.equal(seasonView(s,0,true,true).career!.heroes[0].growth!.total,40);assert.equal(seasonView(s,1,true,true).career!.heroes[0].growth,undefined);
});
test('isolated trial and tiebreak never award XP; existing rewards unchanged',()=>{
 const s=fixture(),formal=fixture();settle(s,2,[2,12],[[0],[6]]);settle(formal,2,[2,12],[[0],[6]],true);assert.deepEqual(s.recruit!.cash,formal.recruit!.cash);assert.equal(s.recruit!.signed[0].experience,undefined);assert.equal(xpTotal(formal.recruit!.signed[0]),20);
 const extra=fixture();extra.fixtures[0].extra=true;settle(extra,1,[12,0],[[0],[6]],true);assert.deepEqual(extra.fixtures[0].xpAwards,[]);assert.equal(xpTotal(extra.recruit!.signed[0]),0);
});
test('server XP gate, existing gold curve, cumulative experience and history',()=>{
 const s=fixture(),r=s.recruit!,h=r.signed[0];const b={...h.build,level:2};assert.deepEqual(XP_THRESHOLDS,[0,20,60,120,200,300,420,560]);assert.throws(()=>applyRecruit(r,0,{action:'train',hero:0,build:b,experience:{earned:999}},10,true),/经验不足/);assert.equal(r.cash[0],500);assert.equal(applyRecruit(r,0,{action:'train',hero:0,build:b},10).cash[0],470);
 h.experience={earned:20,legacy:0,upgrades:[]};const n=applyRecruit(r,0,{action:'train',hero:0,build:b},10,true);assert.equal(n.cash[0],470);assert.equal(xpTotal(n.signed[0]),20);assert.deepEqual(n.signed[0].experience!.upgrades,[{from:1,to:2,at:10,club:0,cost:30,upgradeCost:30,xp:20}]);assert.throws(()=>applyRecruit(n,0,{action:'train',hero:0,build:{...b,level:3}},11,true),/经验不足/);assert.equal(experienceProgress(n.signed[0]).missing,40);
 n.signed[0].experience!.earned=60;const n3=applyRecruit(n,0,{action:'train',hero:0,build:{...b,level:3}},12,true);assert.equal(n3.cash[0],430);assert.equal(xpTotal(n3.signed[0]),60);
});
test('legacy paid levels are credited exactly at the threshold without inventing match XP',()=>{
 const s=fixture(),h=s.recruit!.signed[0];h.build.level=4;assert.deepEqual(experienceOf(h),{earned:0,legacy:120,upgrades:[]});assert.equal(experienceProgress(h).missing,80);settle(s,1,[12,0],[[0],[6]],true);assert.equal(h.experience!.earned,20);assert.equal(h.experience!.legacy,120);assert.equal(xpTotal(h),140);assert.equal(h.build.level,4);
});
test('XP audit insert is uniquely keyed and written only on new settlement',async()=>{
 const before=fixture(),after=structuredClone(before);settle(after,1,[12,0],[[0],[6]],true);const calls:any[]=[];const c:any={query:async(sql:string,params:any[])=>{calls.push([sql,params]);return {rows:[]}}};const clubs=[{id:'A',slot:1,name:'A'},{id:'B',slot:2,name:'B'}];const balances:any={cash:[50000,50000],draft:[600,600],held:[0,0],fragments:[0,0],cores:[0,0]};await persistAssets(c,'W',clubs,before,after,balances,'battle');assert.deepEqual(calls.filter(x=>x[0].startsWith('INSERT INTO formal_xp')).map(x=>x[1]),[['W',1,1,0,'A',20],['W',1,1,6,'B',20]]);assert.match(formalSchema,/PRIMARY KEY\(world_id,season,fixture,hero\)/);
 calls.length=0;await persistAssets(c,'W',clubs,after,after,{...balances,cash:after.recruit!.cash.map(x=>x*100),fragments:after.fragments},'read');assert.equal(calls.filter(x=>x[0].startsWith('INSERT INTO formal_xp')).length,0);
});
