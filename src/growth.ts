// V3.3.1 confirmed growth rules. Practice builds do not debit club wallets.
export const growthCosts=[0,30,70,120,185,265,365,500] as const;
export const attributes=["hp","atk","matk","def","mdef"] as const;
export type Attribute=typeof attributes[number];
export type Points=Record<Attribute,number>;
export type HeroBuild={level:number;route:0|1|null;points:Points;wolf?:Points};
export const blankPoints=():Points=>({hp:0,atk:0,matk:0,def:0,mdef:0});
export const defaultBuild=(id:number):HeroBuild=>({level:2,route:null,points:blankPoints(),...(id===1?{wolf:blankPoints()}:{})});
const caps=[[6,4,2,4,4],[6,0,4,4,4],[4,5,0,3,3],[4,0,5,3,4],[6,4,0,4,3],[5,5,0,3,3],[6,4,3,4,3],[5,0,5,3,5],[6,4,0,4,0]];
export const cap=(id:number,k:Attribute)=>caps[id]?.[attributes.indexOf(k)]??0;
export const spent=(b:HeroBuild)=>attributes.reduce((n,k)=>n+b.points[k]+(b.wolf?.[k]??0),0);
function validPoints(id:number,p:unknown):p is Points{
 return !!p&&typeof p==="object"&&Object.keys(p).length===attributes.length&&attributes.every(k=>Number.isInteger((p as Points)[k])&&(p as Points)[k]>=0&&(p as Points)[k]<=cap(id,k));
}
export function validBuild(id:number,b:unknown):b is HeroBuild{
 if(!b||typeof b!=="object"||id<0||id>=8)return false;
 const x=b as HeroBuild;
 if(Object.keys(x).some(k=>!["level","route","points","wolf"].includes(k)))return false;
 return Number.isInteger(x.level)&&x.level>=1&&x.level<=8&&
 (x.level<4?x.route===null:x.route===0||x.route===1)&&validPoints(id,x.points)&&
 (id===1?validPoints(8,x.wolf):x.wolf===undefined)&&spent(x)<=x.level-1;
}
export function hasNode(u:{build?:HeroBuild},route:0|1,level:number){
 return !!u.build&&u.build.level>=level&&u.build.route===route;
}
export function applyPoints<T extends Points>(base:T,p:Points|undefined):T{
 if(!p)return base;
 return {...base,hp:base.hp+5*p.hp,atk:base.atk+p.atk,matk:base.matk+p.matk,def:base.def+p.def,mdef:base.mdef+p.mdef};
}
// Only nodes whose complete mechanics are implemented appear as usable abilities.
export type Branch={route:0|1;level:4|6|8;name:string;ap?:number;cd?:number;target?:"enemy"|"self";range?:number;desc:string};
export const branchNodes:Record<number,Branch[]> = {
 0:[{route:0,level:4,name:"压迫",desc:"嘲讽冷却降至2回合"},{route:0,level:6,name:"强化嘲讽",desc:"被嘲讽目标造成伤害降低30%"},{route:0,level:8,name:"嘲讽觉醒",desc:"最多嘲讽4人，目标受20%易伤"},{route:1,level:4,name:"盾击",ap:2,cd:3,target:"enemy",range:1,desc:"130%物攻，击退1格，目标下次行动攻击−2"}],
 2:[{route:0,level:4,name:"蓄力射击",ap:3,cd:3,target:"enemy",range:4,desc:"150%物攻，本回合未移动"},{route:0,level:6,name:"重创",desc:"蓄力射击使目标攻击−2，持续2次行动"},{route:0,level:8,name:"致命狙击",ap:4,cd:4,target:"enemy",range:5,desc:"200%物攻，目标低于半血230%，受疗−50%持续2次行动"},{route:1,level:4,name:"疾风步",ap:2,cd:3,target:"self",desc:"本回合移动力+2"},{route:1,level:6,name:"游击射击",desc:"普攻命中英雄后移动力+1，每回合一次"}],
 5:[{route:0,level:6,name:"嗜血本能",desc:"攻击低于半血目标伤害+15%，击败英雄恢复15%最大生命"},{route:0,level:8,name:"血狱狂斩",ap:4,cd:4,target:"enemy",range:1,desc:"200%物攻，目标低于半血250%，直接击败英雄返2 AP"},{route:1,level:4,name:"血肉再生",ap:2,cd:3,target:"self",desc:"恢复20%最大生命"},{route:1,level:6,name:"不灭之躯",desc:"低于半血受伤−15%，治疗提高20%"},{route:1,level:8,name:"血肉献祭",ap:3,cd:4,target:"self",desc:"消耗当前生命20%，获得20%最大生命护盾，持续2次行动"}]
};
export function activeBranch(u:{id:number;build?:HeroBuild},level:number){
 return branchNodes[u.id]?.find(n=>n.level===level&&n.ap&&hasNode(u,n.route,n.level));
}
