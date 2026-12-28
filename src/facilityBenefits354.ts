// Confirmed scheme A. Rates are percentages; all discounts settle in integer cents.
import type {FacilityId} from './clubFacilities.js';
import type {FacilityLevels} from './facilityTrial344.js';
import {trainingCost,type HeroBuild} from './growth.js';
import {upgradeCost} from './economyClient.js';
export type FacilityBenefits={hall:number;training:number;forge:number;academy:number;honors:number};
export const facilityBenefitRules={hall:[0,3,6,10],training:[0,5,10,15],forge:[0,5,10,15],academy:[0,10,20,30],honors:[0,10,25,40]} as const;
export function benefitsForLevels(levels:Partial<FacilityLevels>={}):FacilityBenefits{
 const value=(id:keyof FacilityBenefits)=>facilityBenefitRules[id][(levels[id]??1)-1]??0;
 return {hall:value('hall'),training:value('training'),forge:value('forge'),academy:value('academy'),honors:value('honors')};
}
export const noBenefits=benefitsForLevels();
export const discountedCents=(base:number,rate:number)=>Math.round(base*(100-rate)/100);
export const discountGold=(base:number,rate:number)=>discountedCents(Math.round(base*100),rate)/100;
export function trainingQuote(old:HeroBuild,next:HeroBuild,b:FacilityBenefits=noBenefits){
 const base=trainingCost(old,next),upgrade=discountGold(base.upgrade,b.training),respec=discountGold(base.respec,b.academy),route=discountGold(base.route,b.academy);
 const total=Math.round((upgrade+respec+route)*100)/100;
 return {upgrade,respec,route,total,base:base.total,saved:Math.round((base.total-total)*100)/100};
}
export const equipmentUpgradeQuote=(price:number,level:number,b:FacilityBenefits=noBenefits)=>discountedCents(upgradeCost(price,level),b.forge);
export function benefitText(id:FacilityId,level:number){
 if(id==='healing')return '后勤管理 · 暂无额外收益或战斗加成';
 const v=facilityBenefitRules[id][level-1]??0;
 if(id==='hall')return '每场常规正式赛 +'+v+' G';
 if(id==='honors')return '每个完整正式赛季 +'+v+' G';
 return (id==='training'?'英雄升级金币费':id==='forge'?'装备强化金币费':'属性、路线重置费')+' −'+v+'%';
}
