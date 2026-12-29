// Isolated candidate sessions; no persistence, economy or official battle routes.
import {fresh,play,view,labApplyControl,labIceCells} from "./engine.js";
import {initialBuild} from "../recruitment.js";
import {deterministic} from "./session.js";
import {gearOf,type Gear} from "../equipment.js";
export type GearBattle=ReturnType<typeof fresh>;
export type GearScenario="ice"|"tenacity";
const item=(name:string):Gear=>({name,level:0,unlocked:0});
export function newGearBattle(scenario:GearScenario,equipped:boolean|number):GearBattle{
 const a=initialBuild(2),b=initialBuild(0);a.level=b.level=2;
 if(scenario==="ice"&&equipped)a.equipment={items:{鞋:item("踏雪之靴")}};
 if(scenario==="tenacity"&&equipped)a.equipment={items:{头盔:item("坚毅面甲"),...(Number(equipped)===20?{戒指:item("清心戒")}:{})}};
 return deterministic(364001,()=>fresh("duel",[{starters:[2],bench:[],builds:{2:a}},{starters:[0],bench:[],builds:{0:b}}],{mode:1,positions:[[61],[89]],labProfile:scenario==="ice"?"iceGear":"tenacityGear"}));
}
export function gearView(s:GearBattle){return view(structuredClone(s),s.units[s.order[0]]?.side||1)}
export function gearAct(s:GearBattle,action:string,k=0,path?:number[]){return deterministic((364001+Math.imul(s.version+1,2654435761))>>>0,()=>play(s,s.units[s.order[0]]?.side||1,action,k,path))}
export {labIceCells};
export function controlStimulus(s:GearBattle,kind:"root"|"stun",duration:1|2){
 if(s.labProfile!=="tenacityGear"||s.winner)throw Error("仅韧性沙盘允许注入控制");
 const clone=structuredClone(s);labApplyControl(clone,clone.units[2],kind,duration);return clone;
}
export const tenacityPercent=(s:GearBattle)=>gearOf(s.units[2]).bonus.tenacity;
export type Energy={amount:number;used:boolean};
export function restoreEnergy(s:Energy,eligible:boolean,resource:string,max=3):Energy{
 if(!eligible||!resource||resource.toLowerCase()==="ap"||s.used||s.amount>=max)return s;
 return {amount:Math.min(max,s.amount+1),used:true};
}
export type Rescue={hp:number;used:boolean};
export function rescueBonus(s:Rescue,success:boolean,max=75):Rescue{
 if(!success||s.used||s.hp>=max)return s;
 return {hp:Math.min(max,s.hp+Math.floor(max*.1)),used:true};
}
