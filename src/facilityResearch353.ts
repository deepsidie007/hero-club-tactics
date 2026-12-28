import {benefitsForLevels,discountGold} from "./facilityBenefits354.js";
// Real-club research: read-only planning over the current authenticated snapshot.
import {facilities,type FacilityId,type Level} from './clubFacilities.js';
import {facilityIds,facilityTrialSnapshot} from './facilityTrial344.js';
import {researchNodes,researchReport,constructionBudget,growthBudget,researchUnlocked,type ResearchData,type ResearchSelection,type ResearchReport,type ResearchNode} from './facilityResearch345.js';
import {xpRequired,XP_PER_MATCH,type experienceProgress} from './experience352.js';
import {roster} from './hex.js';
import type {PermanentFacility} from './facility353.js';
export type GrowthRow={id:number}&ReturnType<typeof experienceProgress>;
export type PermanentResearchData=ResearchData&{facilityPermanent?:PermanentFacility|null;permanent?:{exists:boolean;phase:string;heroes:{id:number;level:number}[];growth?:GrowthRow[]};formal?:ResearchData['trial']|null;formalEnabled?:boolean};
export const permanentResearchNodes:Record<FacilityId,readonly [ResearchNode,ResearchNode,ResearchNode,ResearchNode]>={
 ...researchNodes,
 hall:[researchNodes.hall[0],researchNodes.hall[1],{title:'建设预算计算',description:'以永久设施实际等级、经营可用金币及已确认建设费计算资金缺口。'},{title:'全建筑建设规划',description:'一次核对全部永久建筑升至 Lv.4 的剩余预算。'}],
 training:[{title:'永久签约阵容',description:'查看永久签约英雄及经验进度。'},{title:'经验与等级报告',description:'查看实际等级、已达标及满级人数。'},{title:'单英雄培养规划',description:'计算目标等级所需经验、预计出场次数和当前实际升级费。'},{title:'全队培养计划',description:'计算全队经验与金币缺口，区分当前可升级和未达标英雄。'}],
 healing:[{title:'阵容档案',description:'只读查看永久阵容；无额外治疗或伤病。'},{title:'参赛人数检查',description:'按目标赛制检查永久阵容人数。'},{title:'赛况记录',description:'查看已开放的正式赛季记录。'},{title:'赛前后勤清单',description:'核对永久阵容、装备资产与正式比赛状态。'}],
 honors:[{title:'正式赛季积分',description:'查阅正式赛事积分；锁定时不计测试赛成绩。'},{title:'正式比赛概览',description:'正式赛进度、胜场和剩余场次。'},{title:'正式荣誉档案',description:'历史冠军、共同冠军及归档。'},{title:'俱乐部总成就',description:'汇总正式历史荣誉，不发放额外奖励。'}],
};
const fact=(label:string,value:unknown)=>({label,value:String(value??'—')});
const g=(n:number)=>Number((Math.round(n*100)/100).toFixed(2))+' G';
const facts=(...pairs:[string,unknown][])=>pairs.map(([l,v])=>fact(l,v));
const name=(id:number)=>roster[id]?.name??'未知英雄';
const goal=(v:unknown)=>typeof v==='number'&&Number.isInteger(v)&&v>=1&&v<=8?v:8;
export function permanentResearchReport(id:FacilityId,level:Level,data:PermanentResearchData,selection:ResearchSelection={}):ResearchReport|null{
 const s=data.facilityPermanent;if(!s||!researchUnlocked(s.levels[id],level))return null;
 const heroes=data.permanent?.heroes??[],growth=data.permanent?.growth??[],w=data.wallet,available=s.wallet.available/100;
 const rows=growth.map(h=>({label:name(h.id),detail:'Lv.'+h.level+' · '+h.total+' XP · '+(h.maxLevel>h.level?'经验达标':h.level===8?'满级':'距下级 '+h.missing+' XP')}));
 const target=goal(selection.level),team=selection.team===1||selection.team===5?selection.team:3;
 if(id==='hall'){
  if(level===1)return {facts:facts(['经营余额',g(s.wallet.balance/100)],['独立选秀资金',w?g(w.draft):'—'],['正式建设已投入',g(s.spent)])};
  if(level===2)return {facts:facts(['经营余额',g(s.wallet.balance/100)],['可用金币',g(available)],['冻结金币',g(s.wallet.frozen/100)],['冻结占比',s.wallet.balance?(s.wallet.frozen/s.wallet.balance*100).toFixed(1)+'%':'—'])};
  const building=facilityIds.includes(selection.building as FacilityId)?selection.building!:'hall',dest=([1,2,3,4].includes(selection.level??0)?selection.level:4) as Level;
  if(level===3){const cost=constructionBudget(s.levels[building],dest);return {facts:facts(['当前等级','Lv.'+s.levels[building]],['目标等级','Lv.'+Math.max(dest,s.levels[building])],['升级成本',g(cost)],['资金缺口',g(Math.max(0,cost-available))]),note:'实际费用预算，不自动升级。'}}
  const remaining=facilityIds.reduce((sum,k)=>sum+constructionBudget(s.levels[k],4),0);
  return {facts:facts(['已投入',g(s.spent)],['可用经营金币',g(available)],['全部升满还需',g(remaining)],['资金缺口',g(Math.max(0,remaining-available))]),rows:facilities.map(f=>({label:f.name,detail:'Lv.'+s.levels[f.id]+' → Lv.4 · '+g(constructionBudget(s.levels[f.id],4))}))};
 }
 if(id==='training'){
  if(level===1)return {facts:facts(['永久签约',heroes.length+' 人'],['阵容上限','7 人']),rows:rows.length?rows:heroes.map(h=>({label:name(h.id),detail:'Lv.'+h.level}))};
  if(level===2)return {facts:facts(['平均等级',heroes.length?(heroes.reduce((n,h)=>n+h.level,0)/heroes.length).toFixed(1):'—'],['经验达标待升级',growth.filter(h=>h.maxLevel>h.level).length],['满级英雄',heroes.filter(h=>h.level===8).length]),rows};
  const plan=(h:GrowthRow)=>({h,dest:Math.max(h.level,target),cost:discountGold(growthBudget(h.level,target),benefitsForLevels(s.levels).training),missing:Math.max(0,xpRequired(Math.max(h.level,target))-h.total)});
  if(level===3){const h=growth.find(h=>h.id===selection.hero)??growth[0];if(!h)return {facts:[],note:'先签约永久英雄。'};const p=plan(h);
   return {facts:facts(['英雄',name(h.id)],['目标等级','Lv.'+p.dest],['所需经验',xpRequired(p.dest)+' XP'],['当前经验',h.total+' XP'],['经验缺口',p.missing+' XP'],['预计还需出场',Math.ceil(p.missing/XP_PER_MATCH)+' 场'],['升级金币',g(p.cost)],['金币缺口',g(Math.max(0,p.cost-available))]),note:'常规正式比赛出场才产生经验，不含属性或路线重置费。'};}
  const plans=growth.map(plan),cost=plans.reduce((n,p)=>n+p.cost,0),ready=plans.filter(p=>p.cost>0&&!p.missing);
  return {facts:facts(['目标等级','Lv.'+target],['全部升级费',g(cost)],['可用经营金币',g(available)],['总资金缺口',g(Math.max(0,cost-available))],['经验达标待升',ready.length+' 人'],['尚缺经验',plans.filter(p=>p.missing>0).length+' 人']),rows:plans.map(p=>({label:name(p.h.id),detail:'Lv.'+p.h.level+' → Lv.'+p.dest+' · '+g(p.cost)+' · '+(p.missing?'缺 '+p.missing+' XP':'经验达标')})),note:'只算升级费，不执行培养、不消耗经验。'};
 }
 // Public catalogs and maps remain the existing rules, never altered by the building.
 if(id==='forge'||id==='academy'){const r=researchReport(id,level,{wallet:w,facilityTest:facilityTrialSnapshot(s.levels)},selection);return r&&id==='forge'?{...r,note:'目录为基础价格；当前强化金币费减免 '+benefitsForLevels(s.levels).forge+'%，购买、锻造及改造原价不变。'}:r;}
 if(id==='healing'){
  if(level===1)return {facts:facts(['永久签约英雄',heroes.length]),rows:heroes.map(h=>({label:name(h.id),detail:'Lv.'+h.level})),note:'无赛外伤病或额外复活。'};
  if(level===2)return {facts:facts(['赛制',team+'V'+team],['签约人数',heroes.length],['人数检查',heroes.length>=team?'人数足够':'还需 '+(team-heroes.length)+' 人']),note:'仅核对人数，正式资格仍由赛制判定。'};
  if(level===4)return {facts:facts(['正式赛状态',data.formalEnabled?data.formal?.phase??'未开启':'未开放'],['永久阵容',heroes.length+' 人'],['装备资产',w?.items]),rows:[{label:'阵容人数',detail:heroes.length>=team?'人数足够':'签约人数不足'},{label:'后勤医疗',detail:'未开放'},{label:'装备配置',detail:'请在永久英雄管理确认配装'}],note:'无伤病或复活加成。'};
 }
 if(!data.formalEnabled||!data.formal)return {facts:facts(['正式赛状态',data.formalEnabled?'未开启':'未开放']),note:'正式赛事开放后显示自身的正式赛记录；独立测试赛不计入。'};
 // Existing season aggregation is reused with the real season only; replace the test-only note.
 const result=researchReport(id,level,{wallet:w,trial:data.formal,facilityTest:facilityTrialSnapshot(s.levels)},selection);
 return result?{...result,note:'仅显示正式赛记录，不授予额外奖励或改变战斗。'}:null;
}
