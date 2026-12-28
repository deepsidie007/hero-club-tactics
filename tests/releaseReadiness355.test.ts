import test from 'node:test';
import assert from 'node:assert/strict';
import {initialSeason,applySeason,settle,type Season,type Outcome} from '../src/season.js';
import {createRecruit,initialBuild,recruitPool} from '../src/recruitment.js';
import {benefitsForLevels,noBenefits} from '../src/facilityBenefits354.js';
const rng=(n:number)=>n-1;
function setup():Season{
 const s=initialSeason();s.recruit=createRecruit(12,5,7,0,0);s.recruit.phase='management';
 s.recruit.signed=recruitPool(12).map((id,i)=>({id,owner:i<6?0:1,price:30,build:initialBuild(id),played:0,history:[]}));return s;
}
test('five seasons with alternating champions retain unique heroes, XP, archives, income separation and season reward limits',()=>{
 let s=setup(),baseline=setup();
 const max=benefitsForLevels({hall:4,honors:4}),mid=benefitsForLevels({hall:2,honors:2});
 const beforeIds=s.recruit!.signed.map(h=>h.id);
 const picked:[number[],number[]]=[beforeIds.slice(0,5),beforeIds.slice(6,11)];
 for(let year=1;year<=5;year++){
  for(const side of [0,1] as const){s=applySeason(s,side,{action:'openSeason'},year,rng,true,[max,mid]);baseline=applySeason(baseline,side,{action:'openSeason'},year,rng,true,[noBenefits,noBenefits]);}
  const winner:Outcome=year%2?1:2;
  for(let i=0;i<10;i++){
   s=applySeason(s,0,{action:'prepare'},year,rng,true,[max,mid]);baseline=applySeason(baseline,0,{action:'prepare'},year,rng,true);
   const n=s.fixtures[i].format,participants:[number[],number[]]=[picked[0].slice(0,n),picked[1].slice(0,n)];
   settle(s,winner,winner===1?[12,0]:[0,12],participants,true);settle(baseline,winner,winner===1?[12,0]:[0,12],participants,true);
  }
  assert.equal(s.number,year);assert.equal(s.champion,winner);assert.equal(s.archive.length,year);
  assert.deepEqual(s.recruit!.signed.map(h=>h.id),beforeIds);
  assert.deepEqual(s.recruit!.signed.map(h=>h.experience),baseline.recruit!.signed.map(h=>h.experience));
  assert.deepEqual(s.systemIncome,baseline.systemIncome);assert.deepEqual(s.subsidy,baseline.subsidy);assert.ok(s.subsidy.every(x=>x<=100));
  assert.deepEqual(s.recruit!.cash.map((cash,i)=>Math.round((cash-baseline.recruit!.cash[i])*100)/100),[140*year,40*year]);
  assert.deepEqual(s.fragments,[10*year,10*year]);assert.deepEqual(s.cores,[year,year]);
  assert.equal(s.ledger.filter(l=>l.season===year&&l.reason==='总部赛事补贴').length,20);
  assert.equal(s.ledger.filter(l=>l.season===year&&l.reason==='荣誉殿堂赛季赞助').length,2);
  assert.equal(s.archive[0].number,1);
 }
});
