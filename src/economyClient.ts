import {template} from "./equipment.js";
export type Quality="制式"|"精工"|"特性"|"遗物";
export const money=(c:number)=>(c/100).toFixed(2);
export const cents=(v:string|number)=>{if((typeof v!=="string"&&typeof v!=="number")||!/^\d+(?:\.\d{1,2})?$/.test(String(v)))throw Error("金额必须为非负数，最多两位小数");const n=Math.round(Number(v)*100);if(!Number.isSafeInteger(n)||n>10000000000)throw Error("金额超限");return n;};
export function itemRule(name:string){
 const r=template(name);if(!r)throw Error("装备不存在");
 const quality=r[2] as Quality,idx=["制式","精工","特性","遗物"].indexOf(quality),price=Number(r[4])*100;
 return {name,slot:r[0],quality,price,relic:idx===3,forge:idx?price*80/100:0,fragments:[0,4,8,12][idx],cores:Number(idx===3),salvage:[1,2,4,6][idx],salvageCore:Number(idx===3)};
}
export const upgradeCost=(price:number,level:number)=>price*[0,.5,1,1.5][level];
export const sellValue=(price:number,paid:number)=>Math.round((price*60+paid*30)/100);
