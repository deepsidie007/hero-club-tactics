// Presentation helpers only. No rule, stat, visibility or simulation changes.
import {themeColor} from "./animation328.js";
export type Point378={x:number;y:number};
export const idlePhase378=(id:number)=>((Math.max(0,id)*137)%840);
export const idleRate378=.74;
export function healthPlate378(hp:number,maxHP:number,shield:number){
 const max=Number.isFinite(maxHP)&&maxHP>0?maxHP:1;
 const ratio=Math.max(0,Math.min(1,Number.isFinite(hp)?hp/max:0));
 const ward=Math.max(0,Math.min(1,Number.isFinite(shield)?shield/max:0));
 return {ratio,ward,band:ratio<=.25?"critical":ratio<=.5?"wounded":"healthy",width:44*ratio,wardWidth:44*ward};
}
export const artAccent378=(id:number)=>themeColor(id);
// Distinct, low-amplitude pixel particle trajectories; never represent actual range.
export const effectMotifs378=["shield","bone","wind","gravity","stone","claw","leaf","water","claw","mirror","shadow","fire","gear"] as const;
export function particle378(id:number|undefined,index:number,count:number,progress:number,sequence:number,skill:boolean):Point378{
 const t=Math.max(0,Math.min(1,progress)),n=Math.max(1,count),a=index/n*Math.PI*2+(sequence%7)*.12;
 const r=(7+34*t)*(1+(index%3)*.12),x=Math.cos(a),y=Math.sin(a);
 const motif=skill&&id!==undefined?effectMotifs378[id]:undefined;
 switch(motif){
  case "shield": return {x:x*r,y:y*r*.56};
  case "bone": return {x:x*r*.8,y:y*r-11*t};
  case "wind": return {x:Math.cos(a+t*.65)*r*1.16,y:Math.sin(a+t*.65)*r*.5};
  case "gravity": return {x:Math.cos(a+t*2.6)*r,y:Math.sin(a+t*2.6)*r*.67};
  case "stone": return {x:x*r,y:y*r*.32-22*Math.sin(Math.PI*t)};
  case "claw": return {x:x*r*.9+y*9*t,y:y*r*.9-x*10*t};
  case "leaf": return {x:Math.cos(a+t*.8)*r*.8,y:y*r*.6-15*t};
  case "water": return {x:x*r*1.15,y:y*r*.45+Math.sin(a+t*5)*5};
  case "mirror": {const d=Math.max(.65,Math.abs(x)+Math.abs(y));return {x:x*r/d*1.1,y:y*r/d};}
  case "shadow": return {x:x*r*1.15-10*t,y:y*r*.55-8*t};
  case "fire": return {x:x*r*.65,y:y*r*.48-32*t};
  case "gear": return {x:Math.cos(a+t*1.4)*r,y:Math.sin(a+t*1.4)*r};
  default:return {x:x*r,y:y*r};
 }
}
