import {fresh,play,view,type LabProfile} from "./engine.js";
import {initialBuild} from "../recruitment.js";
import {mapDef,type MapId} from "../mapFeatures.js";
import {attackHint,skillHint,interactHint} from "../battleMapMath.js";
import {movementRoutes} from "../movement.js";
export type Scenario="bone"|"wind"|"mechanic";
export const profiles:Record<Scenario,{hero:number;candidate:LabProfile;title:string;rule:string}>={bone:{hero:1,candidate:"soulCommand",title:"闻骨",rule:"魂火弹授权下一轮骸骨狼主动攻击；狼不再进行机会攻击。"},wind:{hero:2,candidate:"markRetreat",title:"听风",rule:"标记目标普攻伤害×1.35；标记普攻后本轮第一次会触发机会攻击的撤离免疫。"},mechanic:{hero:12,candidate:"fort",title:"机枢·墨工",rule:"邻接自己的有效路障时，普通攻击伤害×1.4。"}};
type Battle=ReturnType<typeof fresh>;
export type LabSession={scenario:Scenario;candidate:boolean;seed:number;turnSeed:number;battle:Battle};
export function deterministic<T>(seed:number,fn:()=>T):T{
 const old=Math.random;let n=seed>>>0;Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
 try{return fn()}finally{Math.random=old}
}
export const opponentIds=[0,5,6,7,9,10,11];
export function createLab(scenario:Scenario,candidate:boolean,opponent=0,map:MapId="duel",seed=363001):LabSession{
 const p=profiles[scenario];if(!p||!opponentIds.includes(opponent)||opponent===p.hero||!["duel","duelGrove"].includes(map))throw Error("测试参数无效");
 const board=mapDef(map);
 const near=(q:number,r:number)=>{const k=board.tiles.findIndex(t=>t.q===q&&t.r===r&&t.ap&&!t.spawn&&t.terrain==="平原");if(k<0)throw Error("测试地图中心不可用");return k};
 const a=initialBuild(p.hero),b=initialBuild(opponent);a.level=b.level=2;
 const battle=deterministic(seed,()=>fresh(map,[{starters:[p.hero],bench:[],builds:{[p.hero]:a}},{starters:[opponent],bench:[],builds:{[opponent]:b}}],{mode:1,positions:[[near(0,0)],[near(1,0)]],labProfile:candidate?p.candidate:"reference"}));
 return {scenario,candidate,seed,turnSeed:seed,battle};
}
export function labView(s:LabSession){const side=s.battle.units[s.battle.order[0]]?.side||1;return view(structuredClone(s.battle),side)}
export function availableActions(s:LabSession,k:number){
 const v=labView(s),u=v.units.find(x=>x.id===v.actor);if(!u||v.winner)return [];
 const result:{action:string;label:string;target:number;path?:number[]}[]=[];
 const routes=movementRoutes(v),move=routes.get(k);if(move)result.push({action:"move",label:"移动 "+move.ap+" AP",target:k,path:move.path});
 if(attackHint(v,k))result.push({action:"attack",label:"普通攻击",target:k});
 if(skillHint(v,k)){const target=u.id===0?1<<(v.units.find(x=>x.pos===k)?.id??0):k;result.push({action:"skill",label:"核心技能",target});}
 if(interactHint(v,k))result.push({action:"interact",label:"互动",target:k});
 return result;
}
export function labAct(s:LabSession,action:string,target:number,path?:number[]):LabSession{
 const side=s.battle.units[s.battle.order[0]]?.side;if(!side||s.battle.winner)throw Error("测试对局已结束");
 // Each action uses an isolated deterministic seed, restored immediately; never mutate global game state.
 const next=deterministic((s.seed+Math.imul(s.battle.version+1,2654435761))>>>0,()=>play(s.battle,side,action,target,path));
 return {...s,battle:next,turnSeed:s.turnSeed+1};
}
