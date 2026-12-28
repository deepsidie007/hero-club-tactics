// Permanent facilities use the same confirmed upgrade prices, but no test-wallet credit.
import {facilityIds,facilityTrialSnapshot,nextFacilityCost,validFacility,validLevel,type FacilityLevels,type FacilityHistory} from './facilityTrial344.js';
import type {FacilityId,Level} from './clubFacilities.js';
export type FacilityWallet={balance:number;frozen:number;available:number};
export type PermanentFacility={levels:FacilityLevels;history:FacilityHistory[];spent:number;wallet:FacilityWallet};
export function permanentFacilitySnapshot(raw:Partial<Record<FacilityId,unknown>>={},history:FacilityHistory[]=[],balance=0,frozen=0):PermanentFacility{
 const {levels,spent}=facilityTrialSnapshot(raw,history);
 return {levels,history,spent,wallet:{balance,frozen,available:balance-frozen}};
}
export function permanentUpgrade(s:PermanentFacility,id:unknown,expected:unknown){
 if(!validFacility(id)||!validLevel(expected))return {ok:false,error:'无效建筑或等级'} as const;
 const from=s.levels[id];if(from!==expected)return {ok:false,error:'建筑等级已变化，请刷新后重试'} as const;
 const cost=nextFacilityCost(from);if(cost===null)return {ok:false,error:'建筑已达最高等级'} as const;
 if(s.wallet.available<cost*100)return {ok:false,error:'可用经营金币不足（含拍卖与交易冻结）'} as const;
 return {ok:true,from,to:(from+1) as Level,cost,balance:s.wallet.balance-cost*100} as const;
}
export const permanentFacilityIds=facilityIds;
