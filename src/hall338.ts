// Pure decorative lobby animation. Not part of battle simulation or networking.
import {spriteFrame,eventFacing} from "./animation328.js";
type Patrol={key:string;from:[number,number];to:[number,number];offset:number;pause:number;travel:number};
export const hallPatrols:Patrol[]=[
 {key:"iron",from:[.10,.88],to:[.26,.91],offset:0,pause:1400,travel:3500},
 {key:"wind",from:[.34,.96],to:[.44,.87],offset:2200,pause:1000,travel:3000},
 {key:"star",from:[.56,.87],to:[.66,.96],offset:3800,pause:1750,travel:3200},
 {key:"rage",from:[.74,.91],to:[.90,.88],offset:5900,pause:1200,travel:3400},
];
export function hallActors(ms:number,reduced=false){
 return hallPatrols.map(p=>{
  const period=2*(p.pause+p.travel),t=reduced?0:((Math.max(0,ms)+p.offset)%period),leg=t>=p.pause+p.travel?1:0,lt=t-leg*(p.pause+p.travel);
  const walking=!reduced&&lt>=p.pause,progress=walking?Math.min(1,(lt-p.pause)/p.travel):0;
  const q=leg?1-progress:progress;
  const x=p.from[0]+(p.to[0]-p.from[0])*q,y=p.from[1]+(p.to[1]-p.from[1])*q;
  const a=leg?p.to:p.from,b=leg?p.from:p.to;
  const direction=walking?eventFacing({x:a[0],y:a[1]},{x:b[0],y:b[1]},0):0;
  const pose=walking?"walk":"idle";
  return {key:p.key,x,y,direction,pose,frame:spriteFrame(pose,walking?lt-p.pause:lt,reduced)};
 })
}
/** Keep every character within the width. Wider slots crop architecture above the floor;
 * narrower slots add letterboxing rather than cutting off either patrol lane. */
export function hallRect(width:number,height:number,aspect:number){
 const w=Math.max(0,width),h=Math.max(0,height),a=aspect>0?aspect:1.5;
 const artHeight=w/a;
 return {x:0,y:artHeight<h?(h-artHeight)/2:h-artHeight,width:w,height:artHeight};
}
