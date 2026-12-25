// Facilities, four-level visual previews and budget scenarios. Actual test upgrades are in facilityTrial344.
export const facilities=[
 {id:"hall",name:"俱乐部总部",icon:"flag",desc:"经理办公室与财务中心",purpose:"管理两种独立钱包、俱乐部资料及经营预算。",route:"ledger",labels:["经理室","管理楼","行政大厅","俱乐部总厅"]},
 {id:"training",name:"英雄训练场",icon:"weapon",desc:"招募、签约与英雄培养",purpose:"查看签约阵容、培养属性与天赋；培养费用沿用现有规则。",route:"recruit",labels:["训练庭院","训练场","训练营","综合训练馆"]},
 {id:"forge",name:"装备工坊",icon:"forge",desc:"购买、锻造、强化与仓库",purpose:"接入正式装备仓库、工坊和装备交易。装备规则不因预览等级改变。",route:"forge",labels:["小型工坊","锻造工坊","装备工房","大铸造厅"]},
 {id:"academy",name:"战术研究院",icon:"book",desc:"英雄科技树与阵容研究",purpose:"研究技能路线、查看英雄图鉴及已有赛前阵容系统。",route:"tree",labels:["研习室","战术学院","研究塔","战术研究院"]},
 {id:"healing",name:"医疗中心",icon:"charm",desc:"后勤与恢复规划",purpose:"未来可承接后勤服务；目前没有赛外伤病、额外复活或治疗加成规则。",route:"gallery",labels:["医护站","医疗室","医疗所","医疗中心"]},
 {id:"honors",name:"荣誉殿堂",icon:"trophy",desc:"赛季历史与俱乐部荣誉",purpose:"查看已有赛事积分、历史冠军和英雄公开履历。",route:"season",labels:["纪念馆","荣誉室","荣誉馆","荣誉殿堂"]},
] as const;
export type Facility=typeof facilities[number];
export type FacilityId=Facility["id"];
export type Level=1|2|3|4;
export type PlanEntry={level:Level;cost:number|null;perMatch:number|null};
export type Plan=Partial<Record<FacilityId,PlanEntry>>;
export const levelOf=(n:number):Level=>Math.max(1,Math.min(4,Math.trunc(Number.isFinite(n)?n:1))) as Level;
export const facilityArt="/art/v344/facilities.webp";
export const facilityPosition=(id:FacilityId,level:Level)=>({x:(level-1)*100/3,y:facilities.findIndex(f=>f.id===id)*100/5});
export function parseScenarioMoney(raw:string):number|null{
 if(!/^\d+(?:\.\d{1,2})?$/.test(raw.trim()))return null;
 const n=Math.round(Number(raw.trim())*100);
 return Number.isSafeInteger(n)&&n<=10000000000?n:null;
}
export function summarizePlan(plan:Plan,available:number|null){
 const changed=facilities.map(f=>plan[f.id]).filter((x):x is PlanEntry=>!!x&&x.level>1);
 const knownCost=changed.reduce((s,x)=>s+(x.cost??0),0),knownIncome=changed.reduce((s,x)=>s+(x.perMatch??0),0);
 const unknownCosts=changed.filter(x=>x.cost===null).length,unknownIncome=changed.filter(x=>x.perMatch===null).length;
 return {count:changed.length,knownCost,knownIncome,unknownCosts,unknownIncome,remaining:available===null||unknownCosts?null:available-knownCost,net:unknownCosts||unknownIncome?null:knownIncome*10-knownCost};
}
