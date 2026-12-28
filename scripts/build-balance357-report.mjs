import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {roster,unitStats} from '../src/hex.ts';
import {initialBuild,recruitPool} from '../src/recruitment.ts';
import {cap} from '../src/growth.ts';
import {templates,gearSummary,validLoadout,pendingEffects,isMagic} from '../src/equipment.ts';
const read=phase=>JSON.parse(readFileSync('/tmp/hct357-'+phase+'.json','utf8'));
const ids=recruitPool(12),stages=[{id:'rookie',label:'Lv.1 · 无装备',level:1,route:null},{id:'core',label:'Lv.2 · 无装备',level:2,route:null},{id:'route0',label:'Lv.8 · 路线一',level:8,route:0},{id:'route1',label:'Lv.8 · 路线二',level:8,route:1}];
const mean=(xs)=>xs.length?Math.round(xs.reduce((a,b)=>a+b,0)/xs.length*10)/10:0;
const win=(c,id)=>c.winner&&(c.winner===1?c.a:c.b).includes(id);
const involved=(c,id)=>c.a.includes(id)||c.b.includes(id);
const rates=(cases)=>ids.map(id=>{const cs=cases.filter(c=>involved(c,id));return {id,games:cs.length,wins:cs.filter(c=>win(c,id)).length,losses:cs.filter(c=>c.winner&&!win(c,id)).length,unfinished:cs.filter(c=>!c.winner).length}});
const stats=cases=>({total:cases.length,settled:cases.filter(c=>c.winner).length,blue:cases.filter(c=>c.winner===1).length,red:cases.filter(c=>c.winner===2).length,meanActions:mean(cases.map(c=>c.actions)),meanRounds:mean(cases.map(c=>c.round))});
const duels=stages.map(stage=>{
 const cases=read('duel-'+stage.id);assert.equal(cases.length,132);
 return {...stage,...stats(cases),rates:rates(cases),matrix:ids.flatMap(id=>ids.filter(other=>other!==id).map(other=>{const cs=cases.filter(c=>involved(c,id)&&involved(c,other));assert.equal(cs.length,2);return {id,other,wins:cs.filter(c=>win(c,id)).length,losses:cs.filter(c=>c.winner&&!win(c,id)).length,unfinished:cs.filter(c=>!c.winner).length,map:cs[0].map}}))};
});
const baseline=read('duel-route0'),gear=read('gear');assert.equal(gear.length,96);
const control=c=>baseline.find(b=>b.seed===c.seed&&b.map===c.map&&b.a[0]===c.a[0]&&b.b[0]===c.b[0]);
const outcome=(c,id)=>!c.winner?0:win(c,id)?1:-1;
const gearSummaryRows=[0,1].map(level=>{
 const cs=gear.filter(c=>c.gearLevel===level);assert.equal(cs.length,48);
 const compare=list=>{
  const pairs=list.map(c=>{const b=control(c);assert.ok(b);return [outcome(b,c.equipped),outcome(c,c.equipped)]});
  return {games:list.length,beforeWins:pairs.filter(p=>p[0]===1).length,afterWins:pairs.filter(p=>p[1]===1).length,improved:pairs.filter(p=>p[0]===-1&&p[1]===1).length,worsened:pairs.filter(p=>p[0]===1&&p[1]===-1).length,unfinished:pairs.filter(p=>!p[0]||!p[1]).length,meanCost:mean(list.map(c=>c.cost)),minScore:Math.min(...list.map(c=>c.gearScore)),maxScore:Math.max(...list.map(c=>c.gearScore))};
 };
 return {level,...compare(cs),heroes:ids.map(id=>({id,...compare(cs.filter(c=>c.equipped===id))}))};
});
const teams=read('team'),candidateTeam=read('candidate-team'),candidateBTeam=read('candidateB-team');assert.equal(teams.length,60);assert.equal(candidateTeam.length,20);assert.equal(candidateBTeam.length,20);
const teamRows=[];
for(const format of [3,5])for(const scenario of [...new Set(teams.filter(c=>c.format===format).map(c=>c.scenario))]){
 const all=teams.filter(c=>c.format===format&&c.scenario===scenario),a=all[0].a,b=all[0].b;
 const teamResult=cs=>({a:cs.filter(c=>c.winner&&JSON.stringify(c.winner===1?c.a:c.b)===JSON.stringify(a)).length,b:cs.filter(c=>c.winner&&JSON.stringify(c.winner===1?c.a:c.b)===JSON.stringify(b)).length,unfinished:cs.filter(c=>!c.winner).length,meanRounds:mean(cs.map(c=>c.round)),meanActions:mean(cs.map(c=>c.actions)),scores:cs.map(c=>JSON.stringify(c.a)===JSON.stringify(a)?c.score:c.score.slice().reverse())});
 const stages=['rookie','mixed','unique'].map(stage=>({id:stage,...teamResult(all.filter(c=>c.stage===stage))}));
 stages.push({id:'candidate',...teamResult(candidateTeam.filter(c=>c.format===format&&c.scenario===scenario))},{id:'candidateB',...teamResult(candidateBTeam.filter(c=>c.format===format&&c.scenario===scenario))});
 teamRows.push({format,scenario,label:all[0].label,map:all[0].map,a,b,cost:all.find(c=>c.stage==='unique').teamCost[0],stages})
}
const teamStats=[3,5].flatMap(format=>['rookie','mixed','unique'].map(stage=>({format,stage,...stats(teams.filter(c=>c.format===format&&c.stage===stage))})));
const contributions=[3,5].flatMap(format=>['rookie','mixed','unique'].map(stage=>{
 const cs=teams.filter(c=>c.format===format&&c.stage===stage);
 return {format,stage,heroes:ids.map(id=>{const games=cs.filter(c=>involved(c,id));const values=games.map(c=>c.metrics.find(m=>m[0]===id)??[id,0,0,0,0,0]);return {id,games:games.length,wins:games.filter(c=>win(c,id)).length,unfinished:games.filter(c=>!c.winner).length,damage:mean(values.map(m=>m[1])),healing:mean(values.map(m=>m[2])),scoring:mean(values.map(m=>m[3])),deaths:mean(values.map(m=>m[4]))}})};
}));
const diagnostics=['holdout','candidate','kite','candidateB','candidateB-original'].map(id=>{const cases=read(id);assert.equal(cases.length,132);return {id,...stats(cases),rates:rates(cases)};});
assert.equal(new Set(templates.map(r=>r[1])).size,templates.length);
const audit=[0,1,2,3].map(level=>{
 let valid=0,invalid=0;const reasons={},items={};
 for(const id of ids)for(const r of templates){
  const l={items:{[r[0]]:{name:r[1],level,unlocked:level}}};
  if(validLoadout(id,l))valid++;else{invalid++;items[r[1]]=(items[r[1]]??0)+1;for(const e of gearSummary(id,l).issues)reasons[e]=(reasons[e]??0)+1}
 }
 return {level,valid,invalid,reasons,items};
});
const wolf=['rookie','core','route0','route1'].map(stage=>{
 const cs=read('duel-'+stage).filter(c=>involved(c,1)),sum=id=>cs.reduce((n,c)=>n+(c.metrics.find(m=>m[0]===id)?.[1]??0),0);
 return {stage,games:cs.length,ownerDamage:sum(1),wolfDamage:sum(8)};
});
const currentCases=[...stages.flatMap(s=>read('duel-'+s.id)),...gear,...teams];
const all=[...currentCases,...read('holdout'),...read('candidate'),...read('kite'),...candidateTeam,...read('candidateB'),...read('candidateB-original'),...candidateBTeam];
const sources=Object.fromEntries(['hex','rules','catalog','growth','equipment','mapFeatures','tacticsAI'].map(n=>[n,createHash('sha256').update(readFileSync('src/'+n+'.ts')).digest('hex')]));
const report={version:'3.0.57',date:'2026-12-28',sourceRules:'V3.0.56 current battle engine',sources,current:stats(currentCases),all:stats(all),duels,gear:gearSummaryRows,teams:teamRows,teamStats,contributions,diagnostics,wolf,
 heroes:ids.map(id=>({id,name:roster[id].name,ap:roster[id].ap,hp:roster[id].hp,atk:roster[id].atk,matk:roster[id].matk,def:roster[id].def,mdef:roster[id].mdef,mov:roster[id].mov,spd:roster[id].spd,rng:roster[id].rng})),
 gearAudit:{count:templates.length,quality:Object.fromEntries([...new Set(templates.map(r=>r[2]))].map(q=>[q,templates.filter(r=>r[2]===q).length])),audit,pendingEffects},
 changes:[{id:8,fields:[['HP',55,50],['ATK',9,8]]},{id:5,fields:[['HP',95,90],['ATK',10,9]]},{id:2,fields:[['HP',75,80],['ATK',7,8]]},{id:12,fields:[['ATK',7,8]]}],
 changesB:[{id:8,fields:[['HP',55,40],['ATK',9,6]]},{id:1,fields:[['HP',72,68],['MATK',7,6]]},{id:5,fields:[['HP',95,90],['ATK',10,9]]},{id:6,fields:[['HP',100,95],['ATK',9,8]]},{id:2,fields:[['HP',75,80],['ATK',7,10],['DEF',6,7]]},{id:12,fields:[['HP',78,83],['ATK',7,9]]}],
 methodology:{duel:'每阶段66个不同英雄组合，各交换蓝红方一次；同一组合固定种子和地图。Lv.2 消耗1个属性点；Lv.8 主攻优先、余点生命。闻骨本轮点数投本体，未穷举狼加点。',gear:'Lv.8 路线一同一阵容、种子、地图，单方五件套原价180G/全部强化一级270G，与空装控制对照；每英雄每档4次，世界内装备名字不重复。',team:'3V3六组、5V5四组，交换阵营。Lv.1、Lv.8混合双路线、同阵容等金币且全局唯一装备（每人一件+1）。不使用替补、未穷举阵容。',diagnostic:'Lv.2留出地图和种子，标准AI对照候选数值与远程拉开策略；候选A/B各另跑20场Lv.8团战；B额外复跑原始地图与种子。候选只在模拟进程生效。',cap:'1V1最多300次动作；3V3最多750次、5V5最多950次动作，同时团战最多35轮。超过测试预算记作未决，不是正式平局或比赛时间限制。',limits:'固定启发式AI不是玩家胜率；只覆盖一组属性点分配、有限地图种子及装备组合，未穷举全部72件装备与英雄协同。未改变正式战斗规则。'}};
writeFileSync('public/balance357.json',JSON.stringify(report));
console.log(JSON.stringify({current:report.current,all:report.all,gear:report.gear.map(({heroes,...r})=>r),diagnostics:report.diagnostics.map(({rates,...r})=>({...r,rates:rates.map(x=>[x.id,x.wins])})),teamStats,gearAudit:report.gearAudit},null,2));
