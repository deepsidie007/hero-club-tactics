// Isolated construction research: read-only management tools, never changes gameplay or assets.
import {facilities,type FacilityId,type Level} from "./clubFacilities.js";
import {facilityIds,cumulativeFacilityCost,validLevel,type FacilityTrial} from "./facilityTrial344.js";
import {growthCosts} from "./growth.js";
import {heroTree,treeHeroIds} from "./heroTree.js";
import {roster} from "./hex.js";
import {slots,templates} from "./equipment.js";
import {MAPS,onBoard,type MapId} from "./mapFeatures.js";
export type ResearchNode={title:string;description:string};
export const researchNodes:Record<FacilityId,readonly [ResearchNode,ResearchNode,ResearchNode,ResearchNode]>={
 hall:[{title:"财务总览",description:"查阅经营与选秀资金。"},{title:"冻结资金报告",description:"分解当前经营资金与拍卖冻结占用。"},{title:"建设预算计算",description:"计算指定建筑升至目标等级的实际建设测试费用。"},{title:"全建筑建设规划",description:"计算所有设施升满的剩余测试费用与资金缺口。"}],
 training:[{title:"签约阵容",description:"查看独立测试赛季的签约英雄。"},{title:"等级分布",description:"统计当前阵容的等级和成长进度。"},{title:"培养费用计算",description:"按原有成长费用计算指定英雄的目标等级预算。"},{title:"全队培养计划",description:"计算全队升至选定等级的合计费用，不实际支出。"}],
 forge:[{title:"装备资产",description:"查看现有经营装备数量及挂牌数量。"},{title:"材料清单",description:"查看锻造碎片、核心及现有装备。"},{title:"装备分类图鉴",description:"按六个装备槽查阅基础价格和属性。"},{title:"套装研究目录",description:"比较各套装在指定部位的原有装备和价格。"}],
 academy:[{title:"英雄图鉴",description:"查看12位英雄及基础定位。"},{title:"技能路线研究",description:"查看指定英雄的1–8级完整技能路线，沿用原技能数值。"},{title:"战场地形研究",description:"统计指定地图的可用地形、机关及祭坛格。"},{title:"战术英雄对比",description:"对比两位英雄的基础属性，不增加战斗能力。"}],
 healing:[{title:"阵容档案",description:"只读显示签约英雄数量；无赛外伤病系统。"},{title:"参赛人数检查",description:"按1V1、3V3、5V5所需人数检查测试阵容人数。"},{title:"战况记录",description:"查阅测试赛季进度及胜场，不推断伤病。"},{title:"赛前后勤清单",description:"根据已知阵容、赛季和装备数量生成赛前检查，最终资格以赛制为准。"}],
 honors:[{title:"赛季积分",description:"查看当前测试赛季积分和状态。"},{title:"赛季比赛概览",description:"查看常规赛进度、胜场和剩余场次。"},{title:"荣誉档案",description:"展示历史冠军、共同冠军与归档赛季。"},{title:"俱乐部总成就",description:"汇总当期表现与历史荣耀，不授予额外奖励。"}]
};
export type ResearchData={wallet?:{balance:number;available:number;frozen:number;draft:number;fragments:number;cores:number;items:number;listed:number};trial?:{exists:boolean;heroes:{id:number;level:number}[];number:number;phase:string;points:number;wins:number;completed:number;champions:number;shared:number;archived:number;cash:number|null;draft:number|null};facilityTest?:FacilityTrial|null};
export type ResearchSelection={building?:FacilityId;level?:number;hero?:number;otherHero?:number;slot?:string;map?:MapId;team?:1|3|5};
export type ResearchReport={facts:{label:string;value:string}[];rows?:{label:string;detail:string}[];note?:string};
const fact=(label:string,value:unknown)=>({label,value:String(value??"—")});
const money=(c:number|undefined)=>c===undefined?"—":(c/100).toFixed(2).replace(/\.00$/,"")+" G";
const dollars=(n:number|null|undefined)=>n==null?"—":n+" G";
const nodeLevel=(v:unknown,d:Level=4)=>validLevel(v)?v:d;
const heroName=(id:number)=>roster[id]?.name??"未知英雄";
const goal=(v:unknown)=>typeof v==="number"&&Number.isInteger(v)&&v>=1&&v<=8?v:8;
export const researchUnlocked=(built:Level|undefined,required:Level)=>built!==undefined&&built>=required;
export function growthBudget(current:number,target:number){return growthCosts[Math.max(current,target)-1]-growthCosts[current-1]}
export function constructionBudget(built:Level,target:Level){return cumulativeFacilityCost(Math.max(built,target) as Level)-cumulativeFacilityCost(built)}
export function researchReport(id:FacilityId,required:Level,data:ResearchData,selection:ResearchSelection={}):ResearchReport|null{
 const state=data.facilityTest;if(!state||!researchUnlocked(state.levels[id],required))return null;
 const w=data.wallet,t=data.trial,heroes=t?.heroes??[],actual=state.levels;
 const building=facilityIds.includes(selection.building as FacilityId)?selection.building!:"hall",target=nodeLevel(selection.level);
 const hero=treeHeroIds.includes(selection.hero as number)?selection.hero!:treeHeroIds[0],other=treeHeroIds.includes(selection.otherHero as number)?selection.otherHero!:treeHeroIds[1];
 const slot=slots.includes(selection.slot as any)?selection.slot!:slots[0],map=selection.map&&Object.prototype.hasOwnProperty.call(MAPS,selection.map)?selection.map:"river",team=selection.team===1||selection.team===3||selection.team===5?selection.team:3;
 const facts=(...pairs:[string,unknown][])=>pairs.map(([l,v])=>fact(l,v));
 const signRows=heroes.map(h=>({label:heroName(h.id),detail:"Lv."+h.level}));
 const seasonFacts=facts(["当前赛季",t?.exists?"第"+t.number+"季":"未开启"],["赛季状态",t?.phase],["积分",t?.points]);
 const honorFacts=facts(["冠军",t?.champions],["共同冠军",t?.shared],["归档赛季",t?.archived]);
 if(id==="hall"){
  if(required===1)return {facts:facts(["经营资金",money(w?.balance)],["选秀资金",dollars(w?.draft)],["独立建设测试",dollars(state.balance)])};
  if(required===2)return {facts:facts(["总经营资金",money(w?.balance)],["可用金币",money(w?.available)],["冻结金币",money(w?.frozen)],["冻结占比",w&&w.balance>0?(w.frozen/w.balance*100).toFixed(1)+"%":"—"])};
  if(required===3){const cost=constructionBudget(actual[building],target);return {facts:facts(["当前等级","Lv."+actual[building]],["目标等级","Lv."+target],["升级成本",dollars(cost)],["资金缺口",dollars(Math.max(0,cost-state.balance))]),note:"只计算预算，不执行升级。"}}
  const remaining=facilityIds.reduce((sum,k)=>sum+constructionBudget(actual[k],4),0);return {facts:facts(["已投入",dollars(state.spent)],["可用测试资金",dollars(state.balance)],["全部升满还需",dollars(remaining)],["资金缺口",dollars(Math.max(0,remaining-state.balance))]),rows:facilities.map(f=>({label:f.name,detail:"Lv."+actual[f.id]+" → Lv.4 · "+constructionBudget(actual[f.id],4)+" G"}))};
 }
 if(id==="training"){
  if(required===1)return {facts:facts(["已签约",heroes.length+" 人"],["测试阵容上限","7 人"]),rows:signRows};
  if(required===2)return {facts:facts(["平均等级",heroes.length?(heroes.reduce((s,h)=>s+h.level,0)/heroes.length).toFixed(1):"—"],["已满级",heroes.filter(h=>h.level===8).length]),rows:Array.from({length:8},(_,i)=>({label:"Lv."+(i+1),detail:heroes.filter(h=>h.level===i+1).length+" 人"}))};
  if(required===3){const h=heroes.find(h=>h.id===selection.hero)??heroes[0];const dest=goal(selection.level);return h?{facts:facts(["英雄",heroName(h.id)],["当前等级","Lv."+h.level],["目标等级","Lv."+Math.max(h.level,dest)],["预计费用",dollars(growthBudget(h.level,dest))]),note:"原有成长费用；不扣除测试或正式资金。"}:{facts:[],note:"先签约测试英雄。"}}
  const dest=goal(selection.level);return {facts:facts(["预计培养总费用",dollars(heroes.reduce((s,h)=>s+growthBudget(h.level,dest),0))],["测试赛季可用资金",dollars(t?.cash)],["目标等级","Lv."+dest]),rows:heroes.map(h=>({label:heroName(h.id),detail:"Lv."+h.level+" → Lv."+Math.max(h.level,dest)+" · "+growthBudget(h.level,dest)+" G"})),note:"目标低于现有等级时不降级；仅预算。"};
 }
 if(id==="forge"){
  if(required===1)return {facts:facts(["拥有装备",w?.items],["挂牌装备",w?.listed])};
  if(required===2)return {facts:facts(["锻造碎片",w?.fragments],["锻造核心",w?.cores],["拥有装备",w?.items])};
  const items=templates.filter(r=>r[0]===slot);return {facts:facts(["装备部位",slot],["图鉴数量",items.length]),rows:(required===3?items:items.filter(r=>r[7]!=="散").sort((a,b)=>String(a[7]).localeCompare(String(b[7])))).map(r=>({label:required===4?r[7]+" · "+r[1]:String(r[1]),detail:r[3]+" · "+r[4]+" G"})),note:"仅显示已有装备目录，不开放额外装备槽或折扣。"};
 }
 if(id==="academy"){
  if(required===1)return {facts:facts(["英雄数量",treeHeroIds.length]),rows:treeHeroIds.map(i=>({label:heroName(i),detail:"基础生命 "+roster[i].hp+" · 速度 "+roster[i].spd}))};
  if(required===2){const tree=heroTree(hero);return {facts:facts(["英雄",tree.name]),rows:[...tree.trunk,...tree.routes.flatMap(r=>r.nodes.map(n=>({...n,name:r.name+" · "+n.name})))].map(n=>({label:"Lv."+n.level+" "+n.name,detail:n.desc+(n.ap===undefined?"":" · "+n.ap+" AP")+(n.cd===undefined?"":" · CD "+n.cd)}))}}
  if(required===3){const m=MAPS[map],tiles=m.tiles.filter((_,i)=>onBoard(map,i));return {facts:facts(["地图",m.name],["战场格",tiles.length],["祭坛格",tiles.filter(x=>x.zone).length],["地图机关",m.features.length]),rows:[...new Set(tiles.map(t=>t.terrain))].map(k=>({label:k,detail:tiles.filter(x=>x.terrain===k).length+" 格"}))}}
  const a=roster[hero],b=roster[other];return {facts:facts(["英雄 A",a.name],["英雄 B",b.name]),rows:(["hp","atk","matk","def","mdef","spd","mov","rng"] as const).map(k=>({label:k.toUpperCase(),detail:String(a[k])+" / "+String(b[k])})),note:"基础属性对比，不含装备、成长或战场状态。"};
 }
 if(id==="healing"){
  if(required===1)return {facts:facts(["测试签约英雄",heroes.length]),rows:signRows,note:"暂无赛外伤病或额外复活机制。"};
  if(required===2)return {facts:facts(["赛制",team+"V"+team],["签约人数",heroes.length],["人数检查",heroes.length>=team?"人数足够":"还需 "+(team-heroes.length)+" 人"]),note:"只检查人数，不代表赛事最终资格。"};
  if(required===3)return {facts:[...seasonFacts,...facts(["常规赛已完成",t?.completed],["胜场",t?.wins])],note:"不存在赛外伤病扣除。"};
  return {facts:facts(["测试赛季",t?.exists?"已建立":"未建立"],["签约阵容",heroes.length+" 人"],["经营装备资产",w?.items]),rows:[{label:"阵容人数",detail:heroes.length>=team?"人数足够":"签约人数不足"},{"label":"赛季状态",detail:t?.phase??"未读取"},{"label":"赛外治疗",detail:"未开放"}],note:"仅检查可见记录，不修改英雄生命或装备。"};
 }
 if(required===1)return {facts:seasonFacts};
 if(required===2)return {facts:[...seasonFacts,...facts(["常规赛已完成",t?.completed],["剩余常规赛",t?Math.max(0,10-t.completed):"—"],["胜场",t?.wins])]};
 if(required===3)return {facts:honorFacts};
 return {facts:[...seasonFacts,...honorFacts,...facts(["已完成常规赛",t?.completed],["胜场",t?.wins])],note:"独立测试赛季成绩，不计入正式永久资产。"};
}
