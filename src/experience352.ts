// Permanent experience only. Never store growth meta in the battle HeroBuild.
import type {Signed,Side} from './recruitment.js';
import {growthCosts} from './growth.js';
export const XP_PER_MATCH=20;
export const XP_THRESHOLDS=[0,20,60,120,200,300,420,560] as const;
export type UpgradeRecord={from:number;to:number;at:number;club:Side;cost:number;upgradeCost:number;xp:number};
export type HeroExperience={earned:number;legacy:number;upgrades:UpgradeRecord[]};
export type XPAward={hero:number;side:Side;amount:number};
export const xpRequired=(level:number)=>XP_THRESHOLDS[level-1]??Infinity;
export function experienceOf(h:Pick<Signed,'build'|'experience'>):HeroExperience{
 // Legacy paid levels remain valid. Explicit zero for new Lv.1 heroes; no invented match records.
 return h.experience??{earned:0,legacy:xpRequired(h.build.level),upgrades:[]};
}
export function xpTotal(h:Pick<Signed,'build'|'experience'>){const e=experienceOf(h);return e.earned+e.legacy}
export function maximumLevel(h:Pick<Signed,'build'|'experience'>){
 const total=xpTotal(h);return Math.max(h.build.level,XP_THRESHOLDS.filter(n=>n<=total).length);
}
export function canUpgradeXP(h:Pick<Signed,'build'|'experience'>,level:number){return Number.isInteger(level)&&level>=h.build.level&&level<=8&&level<=maximumLevel(h)}
export function requireExperience(h:Signed,level:number){
 if(!canUpgradeXP(h,level))throw Error('正式比赛经验不足，Lv.'+level+' 需要累计 '+xpRequired(level)+' XP');
}
export function experienceProgress(h:Pick<Signed,'build'|'experience'>){
 const level=h.build.level,total=xpTotal(h),e=experienceOf(h),target=level<8?xpRequired(level+1):null,base=xpRequired(level);
 return {level,total,earned:e.earned,legacy:e.legacy,maxLevel:maximumLevel(h),nextXP:target,missing:target===null?0:Math.max(0,target-total),progress:target===null?100:Math.max(0,Math.min(100,Math.round((total-base)/(target-base)*100))),nextCost:level<8?growthCosts[level]-growthCosts[level-1]:0};
}
// The match engine supplies actual fielded heroes; duplicate IDs, enemy IDs, summons and unfielded substitutes cannot earn XP.
export function awardAppearanceXP(signed:Signed[],participants:[number[],number[]],extra:boolean):XPAward[]{
 if(extra)return [];
 const awards:XPAward[]=[];
 for(const h of signed){
  if(h.id===8||!participants[h.owner].includes(h.id))continue;
  const e=experienceOf(h);h.experience={...e,earned:e.earned+XP_PER_MATCH};
  awards.push({hero:h.id,side:h.owner,amount:XP_PER_MATCH});
 }
 return awards;
}
