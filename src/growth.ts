import {validLoadout,type Loadout} from "./equipment.js";
// V3.3.1 confirmed growth rules. Practice builds do not debit club wallets.
export const growthCosts=[0,30,70,120,185,265,365,500] as const;
export const attributes=["hp","atk","matk","def","mdef"] as const;
export type Attribute=typeof attributes[number];
export type Points=Record<Attribute,number>;
export type HeroBuild={level:number;route:0|1|null;points:Points;wolf?:Points;equipment?:Loadout};
export const blankPoints=():Points=>({hp:0,atk:0,matk:0,def:0,mdef:0});
export const defaultBuild=(id:number):HeroBuild=>({level:2,route:null,points:blankPoints(),...(id===1?{wolf:blankPoints()}:{})});
const caps=[[6,4,2,4,4],[6,0,4,4,4],[4,5,0,3,3],[4,0,5,3,4],[6,4,0,4,3],[5,5,0,3,3],[6,4,3,4,3],[5,0,5,3,5],[6,4,0,4,0],[6,4,0,4,5],[4,5,0,3,3],[4,0,5,3,4],[5,4,0,4,3]];
export const cap=(id:number,k:Attribute)=>caps[id]?.[attributes.indexOf(k)]??0;
export const spent=(b:HeroBuild)=>attributes.reduce((n,k)=>n+b.points[k]+(b.wolf?.[k]??0),0);
function validPoints(id:number,p:unknown):p is Points{
 return !!p&&typeof p==="object"&&Object.keys(p).length===attributes.length&&attributes.every(k=>Number.isInteger((p as Points)[k])&&(p as Points)[k]>=0&&(p as Points)[k]<=cap(id,k));
}
export function validBuild(id:number,b:unknown):b is HeroBuild{
 if(!b||typeof b!=="object"||id<0||id===8||id>12)return false;
 const x=b as HeroBuild;
 if(Object.keys(x).some(k=>!["level","route","points","wolf","equipment"].includes(k)))return false;
 return Number.isInteger(x.level)&&x.level>=1&&x.level<=8&&
 (x.level<4?x.route===null:x.route===0||x.route===1)&&validPoints(id,x.points)&&
 (id===1?validPoints(8,x.wolf):x.wolf===undefined)&&spent(x)<=x.level-1&&(x.equipment===undefined||validLoadout(id,x.equipment));
}
export function trainingCost(old:HeroBuild,next:HeroBuild){
 const upgrade=growthCosts[next.level-1]-growthCosts[old.level-1];
 const respec=attributes.some(k=>next.points[k]<old.points[k]||(next.wolf?.[k]??0)<(old.wolf?.[k]??0))?30:0;
 const route=old.route!==null&&next.route!==old.route?50:0;
 return {upgrade,respec,route,total:upgrade+respec+route};
}
export function hasNode(u:{build?:HeroBuild},route:0|1,level:number){
 return !!u.build&&u.build.level>=level&&u.build.route===route;
}
export function applyPoints<T extends Points>(base:T,p:Points|undefined):T{
 if(!p)return base;
 return {...base,hp:base.hp+5*p.hp,atk:base.atk+p.atk,matk:base.matk+p.matk,def:base.def+p.def,mdef:base.mdef+p.mdef};
}
// Only nodes whose complete mechanics are implemented appear as usable abilities.
export type Branch={route:0|1;level:4|6|8;name:string;ap?:number;cd?:number;target?:"enemy"|"self"|"ally"|"area"|"double"|"burrow"|"ball"|"structure"|"pairCells"|"line";range?:number;attack?:boolean;desc:string};
export const branchNodes:Record<number,Branch[]> = {
 0:[{route:0,level:4,name:"压迫",desc:"嘲讽冷却降至2回合"},{route:0,level:6,name:"强化嘲讽",desc:"被嘲讽目标造成伤害降低30%"},{route:0,level:8,name:"嘲讽觉醒",desc:"最多嘲讽4人，目标受20%易伤"},{route:1,level:4,name:"盾击",ap:2,cd:3,target:"enemy",range:1,desc:"130%物攻，击退1格，目标下次行动攻击−2"}],
 2:[{route:0,level:4,name:"蓄力射击",ap:3,cd:3,target:"enemy",range:4,desc:"150%物攻，本回合未移动"},{route:0,level:6,name:"重创",desc:"蓄力射击使目标攻击−2，持续2次行动"},{route:0,level:8,name:"致命狙击",ap:4,cd:4,target:"enemy",range:5,desc:"200%物攻，目标低于半血230%，受疗−50%持续2次行动"},{route:1,level:4,name:"疾风步",ap:2,cd:3,target:"self",desc:"本回合移动力+2"},{route:1,level:6,name:"游击射击",desc:"普攻命中英雄后移动力+1，每回合一次"}],
 5:[{route:0,level:6,name:"嗜血本能",desc:"攻击低于半血目标伤害+15%，击败英雄恢复15%最大生命"},{route:0,level:8,name:"血狱狂斩",ap:4,cd:4,target:"enemy",range:1,desc:"200%物攻，目标低于半血250%，直接击败英雄返2 AP"},{route:1,level:4,name:"血肉再生",ap:2,cd:3,target:"self",desc:"恢复20%最大生命"},{route:1,level:6,name:"不灭之躯",desc:"低于半血受伤−15%，治疗提高20%"},{route:1,level:8,name:"血肉献祭",ap:3,cd:4,target:"self",desc:"消耗当前生命20%，获得20%最大生命护盾，持续2次行动"}]
};
// Confirmed rules and explicitly documented prototype details, never invented magnitudes.
const node=(route:0|1,level:4|6|8,name:string,desc:string,ap?:number,cd?:number,target?:Branch["target"],range?:number,attack=false):Branch=>({route,level,name,desc,ap,cd,target,range,attack});
branchNodes[0].push(node(1,6,"破甲","物攻+2；盾击固定穿透2"),node(1,8,"裂地重击","180%物攻，击退2格；不可破坏障碍碰撞额外50%伤害及眩晕1次行动",4,2,"enemy",1,true));
branchNodes[1]=[node(0,4,"撕裂之爪","狼普攻额外30%攻击伤害，目标MOV−2"),node(0,6,"夹击","闻骨可合法普攻目标时，狼主动攻击力+2"),node(0,8,"猎杀本能","狼对低于50%生命英雄额外15%攻击伤害"),node(1,4,"碎骨重生","狼恢复50%最大HP，DEF降至1直至下次行动",2,5,"self"),node(1,6,"不灭骨躯","碎骨重生冷却3，取消降防"),node(1,8,"骨魂守护","本体和狼各获20%最大HP盾，至下次自身行动开始",3,4,"self")];
branchNodes[8]=[node(1,4,"碎骨重生","恢复50%最大HP；未学不灭骨躯时DEF暂降至1",2,5,"self")];
branchNodes[2].push(node(1,8,"风影连射","选两名目标或同一目标两次，各75%物攻，射程3，攻击后MOV+1",4,3,"double",3,true));
branchNodes[3]=[node(0,4,"重力共鸣","引力4格，共享冷却2"),node(0,6,"引斥领域","固定半径2，敌方MOV−2，维持2次自身行动",3,4,"self"),node(0,8,"空间禁锢","3格内目标及相邻一圈，敌方禁移动和位移技能1次行动",4,5,"area",3),node(1,4,"引斥球","选3格内中心及三个轴向之一，9格区域减速，下一次行动开始爆发150%法攻，敌我均受影响",3,4,"ball",3,true),node(1,6,"引斥强化","引斥球倍率180%，冷却3次"),node(1,8,"空间崩塌","3格内中心，19格爆发180%法攻，存活敌方MOV−1，和引斥球共享冷却",4,4,"area",3,true)];
branchNodes[4]=[node(0,4,"潜地突袭","从完工洞口出地并攻击相邻敌人150%物攻",3,3,"burrow",1,true),node(0,6,"猎杀本能","主动出洞后首次攻击+30%，半血以下再+10%"),node(0,8,"地脉处决","从地下出洞攻击200%物攻，半血以下250%，击杀可重新入地",4,4,"burrow",1,true),node(1,4,"震地猛击","自身周围1格敌方英雄100%物攻",3,3,"self",1,true),node(1,6,"地裂","震地猛击扩大至半径2，敌方MOV−1"),node(1,8,"地脉崩裂","半径2敌方英雄180%物攻、MOV−2；建筑200%基础伤害",4,4,"self",2,true)];
branchNodes[5].push(node(0,4,"撕裂爪","150%物攻，流血两次目标行动开始各3点固定伤害",3,3,"enemy",1,true));
branchNodes[6]=[node(0,4,"荆棘回春","普攻命中英雄：自身和邻近最低生命友军恢复50% MATK"),node(0,6,"生命共鸣","生命汲取额外治疗第二名友军50% MATK；无友军自身150%"),node(0,8,"生命绽放","半径2友方恢复180% MATK，清普通减速",4,5,"self"),node(1,4,"荆棘护体","原型：150% MATK盾，近战主动攻击反弹2固定伤害",2,3,"self"),node(1,6,"根须庇护","相邻友方直接伤害分担30%，每次行动最多2次，可致死"),node(1,8,"古木壁垒","原型：半径2，友方100% MATK盾及15%减伤，敌方入内MOV−1",4,5,"self")];
branchNodes[7]=[node(0,4,"寒流缠绕","3格内敌人MOV−2，持续2次行动",2,3,"enemy",3),node(0,6,"冰封水域","3格内半径1，敌方步入/移动MOV−2，维持2次自身行动",3,4,"area",3),node(0,8,"极寒潮汐","4格内半径2敌人120%法攻及MOV−2；缠绕目标首步额外2AP",4,5,"area",4,true),node(1,4,"水幕庇护","3格内友方150% MATK盾，2次目标行动（原型盾量）",2,3,"ally",3),node(1,6,"潮汐共鸣","潮汐之泉附加另一名最低生命友方，治疗量为主目标60%"),node(1,8,"生命潮汐","半径2友方160% MATK治疗、80% MATK盾持续1次目标行动（原型盾量）",4,5,"self")];
branchNodes[9]=[node(0,4,"镜盾精通","镜盾冷却2"),node(0,6,"折光守护","镜盾16，射程2"),node(0,8,"万镜领域","半径2友方魔法盾14，2次目标行动",4,5,"self"),node(1,4,"破镜斩","140%物攻，法防−2持续1次行动",3,3,"enemy",1,true),node(1,6,"魔力瓦解","破镜斩150%，降法防2次行动"),node(1,8,"破咒裁决","移除最多6盾，180%物攻",3,4,"enemy",1,true)];
branchNodes[10]=[node(0,4,"孤影突刺","140%物攻，孤立175%",3,3,"enemy",1,true),node(0,6,"弱点洞察","孤影突刺固定穿透2"),node(0,8,"暗夜处决","190%物攻，孤立220%",4,4,"enemy",1,true),node(1,4,"断脉","120%物攻，受疗−35%持续2次行动",3,3,"enemy",1,true),node(1,6,"经脉封锁","断脉额外MOV−1一次行动"),node(1,8,"封命之刃","170%物攻，受疗−50%持续2次行动",4,4,"enemy",1,true)];
branchNodes[11]=[node(0,4,"余烬","炎火弹灼烧3点"),node(0,6,"炎爆术","范围1，100%法攻，敌我均受伤",3,4,"area",3,true),node(0,8,"天火降临","范围1，145%法攻及两次灼烧，共享炎爆冷却",4,5,"area",3,true),node(1,4,"燃烧领域","七格火场触发4固定伤害",3,4,"area",3,true),node(1,6,"灼热大地","火场MOV−1一次行动"),node(1,8,"烈焰封路","直线三格火场触发6固定伤害，与领域共享冷却",4,4,"line",3,true)];
branchNodes[12]=[node(0,4,"高级工事","路障22HP，建造射程2"),node(0,6,"紧急修复","修复己方路障10HP",2,3,"structure",2),node(0,8,"战场封锁","两座12HP临时路障，与核心建造共享冷却",4,5,"pairCells",2),node(1,4,"穿甲弩炮","130%物攻，固定穿透2",3,3,"enemy",3,true),node(1,6,"破械专家","弩炮对建筑额外50%伤害"),node(1,8,"绞索重炮","160%物攻，拉近1格",4,4,"enemy",3,true)];
export const attacks=(n:Branch)=>n.attack??n.target==="enemy";
export const packTargets=(first:number,second:number)=>first*256+second;
export const unpackTargets=(value:number)=>[Math.floor(value/256),value%256] as const;
export function activeBranch(u:{id:number;build?:HeroBuild},level:number){
 const n=branchNodes[u.id]?.find(n=>n.level===level&&n.ap&&hasNode(u,n.route,n.level)&&!(u.id===1&&level===4&&n.route===1));return n&&((u.id===8&&hasNode(u,1,6))||(u.id===3&&level===4&&hasNode(u,1,6)))?{...n,cd:3}:n;
}
