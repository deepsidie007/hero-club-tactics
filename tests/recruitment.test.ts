import test from "node:test";
import assert from "node:assert/strict";
import {createRecruit,applyRecruit,advanceExpired,counts,canWin,initialBuild,feasible,type Side,type Recruit} from "../src/recruitment.js";
const t=1000;
const next=(s:Recruit,side:Side,b:any)=>applyRecruit(s,side,b,t);
function complete(s:Recruit){
 while(s.phase==="draft"){
 const id=s.attempts.findIndex((a,i)=>a===0&&!s.signed.some(h=>h.id===i));
 const nom=s.nominee;s=next(s,nom,{action:"nominate",hero:id});
 const winner=canWin(s,nom,30)?nom:(1-nom) as Side;
 s=next(s,winner,{action:"bid",hero:id,amount:30});s=next(s,(1-winner) as Side,{action:"pass",hero:id});
 }
 return s;
}
test("8人独立选秀，全部唯一签约，预算扣除且阵容合法",()=>{
 const s=complete(createRecruit(8,3,5,0,t));assert.equal(s.signed.length,8);assert.equal(new Set(s.signed.map(h=>h.id)).size,8);assert.ok(counts(s).every(n=>n>=3&&n<=5));assert.equal(s.draft[0]+s.draft[1],1200-8*30);assert.deepEqual(s.cash,[500,500]);
});
test("正式几何12人5–7可分配；8人不允许正式规则",()=>{
 assert.throws(()=>createRecruit(8,5,7,0,t));assert.ok(feasible([0,0],[600,600],12,5,7));assert.equal(complete(createRecruit(12,5,7,1,t)).signed.length,12);
});
test("超额报价、非提名者、错误拍卖、重复出价均拒绝",()=>{
 let s=createRecruit(8,3,5,0,t);assert.throws(()=>next(s,1,{action:"nominate",hero:0}));s=next(s,0,{action:"nominate",hero:0});assert.throws(()=>next(s,0,{action:"bid",hero:0,amount:600}));s=next(s,0,{action:"bid",hero:0,amount:30});assert.throws(()=>next(s,1,{action:"bid",hero:0,amount:34}));assert.throws(()=>next(s,0,{action:"bid",hero:0,amount:50}));assert.throws(()=>next(s,1,{action:"pass",hero:1}));
});
test("无人出价流拍，重拍后30G强制签约",()=>{
 let s=createRecruit(8,3,5,0,t);
 for(let round=0;round<2;round++)for(let i=0;i<8;i++){s=next(s,s.nominee,{action:"nominate",hero:i});s=next(s,0,{action:"pass",hero:i});s=next(s,1,{action:"pass",hero:i});}
 assert.equal(s.phase,"management");assert.equal(s.signed.length,8);assert.equal(s.draft[0]+s.draft[1],960);
});
test("超时结算、培养扣费且保护三场正式比赛",()=>{
 let s=createRecruit(8,3,5,0,t);s=next(s,0,{action:"nominate",hero:0});s=next(s,0,{action:"bid",hero:0,amount:30});assert.ok(advanceExpired(s,t+86400000));assert.equal(s.signed[0].owner,0);
 s=complete(s);s=next(s,0,{action:"train",hero:0,build:{...initialBuild(0),level:4,route:0}});assert.equal(s.cash[0],380);assert.throws(()=>next(s,0,{action:"offer",hero:0,price:30,hours:24,offerId:"x"}));
});
test("模拟转会保留培养和履历，双确认后资金转移",()=>{
 let s=complete(createRecruit(8,3,5,0,t));const h=s.signed.find(h=>h.owner===0)!;h.played=3;
 s=next(s,0,{action:"train",hero:h.id,build:{...initialBuild(h.id),level:4,route:0}});
 const before=structuredClone(s.signed.find(x=>x.id===h.id)!.build);
 s=next(s,0,{action:"offer",hero:h.id,price:65,hours:24,offerId:"x"});assert.throws(()=>next(s,1,{action:"accept",offerId:"x",confirm:false}));s=next(s,1,{action:"accept",offerId:"x",confirm:true});
 const after=s.signed.find(x=>x.id===h.id)!;assert.equal(after.owner,1);assert.deepEqual(after.build,before);assert.equal(after.history.length,2);assert.equal(s.cash[1],435);
});
