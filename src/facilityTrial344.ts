// V3.0.44 isolated construction test, amounts in whole G.
// No wallet, season, equipment, draft or combat asset is modified.
import {facilities,type FacilityId,type Level} from "./clubFacilities.js";
export const facilityTestInitial=500;
export const facilityStepCosts={1:50,2:100,3:200} as const;
export const facilityIds=facilities.map(f=>f.id);
export type FacilityLevels=Record<FacilityId,Level>;
export type FacilityHistory={facility:FacilityId;from:Level;to:Level;cost:number;at:string};
export type FacilityTrial={initial:number;balance:number;spent:number;levels:FacilityLevels;history:FacilityHistory[]};
export const validFacility=(x:unknown):x is FacilityId=>typeof x==="string"&&facilityIds.includes(x as FacilityId);
export const validLevel=(x:unknown):x is Level=>typeof x==="number"&&Number.isInteger(x)&&x>=1&&x<=4;
export function nextFacilityCost(level:Level):number|null{return level===4?null:facilityStepCosts[level]}
export function cumulativeFacilityCost(level:Level){return [0,50,150,350][level-1]}
export function facilityTrialSnapshot(raw:Partial<Record<FacilityId,unknown>>={},history:FacilityHistory[]=[]):FacilityTrial{
 const levels=Object.fromEntries(facilityIds.map(id=>[id,validLevel(raw[id])?raw[id]:1])) as FacilityLevels;
 const spent=facilityIds.reduce((sum,id)=>sum+cumulativeFacilityCost(levels[id]),0);
 return {initial:facilityTestInitial,balance:facilityTestInitial-spent,spent,levels,history};
}
export type UpgradeDecision={ok:true;from:Level;to:Level;cost:number;balance:number}|{ok:false;error:string};
export function facilityUpgrade(state:FacilityTrial,id:unknown,expected:unknown):UpgradeDecision{
 if(!validFacility(id)||!validLevel(expected))return {ok:false,error:"无效建筑或等级"};
 const from=state.levels[id];if(from!==expected)return {ok:false,error:"建筑等级已变化，请刷新后重试"};
 const cost=nextFacilityCost(from);if(cost===null)return {ok:false,error:"建筑已达最高等级"};
 if(state.balance<cost)return {ok:false,error:"独立建设测试资金不足"};
 return {ok:true,from,to:(from+1) as Level,cost,balance:state.balance-cost};
}
