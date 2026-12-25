// Pure decorative lobby animation. Not part of battle simulation or networking.
import {spriteFrame,eventFacing} from "./animation328.js";
// Lobby pacing is deliberately independent of the fast tactical combat timeline.
export const hallWalkRate=.43;
export const hallIdleRate=.65;
type Patrol={key:string;from:[number,number];to:[number,number];offset:number;pause:number;travel:number};
export const hallPatrols:Patrol[]=[
 {key:"iron",from:[.10,.88],to:[.26,.91],offset:0,pause:3100,travel:8500},
 {key:"wind",from:[.34,.96],to:[.44,.87],offset:4300,pause:2700,travel:7600},
 {key:"star",from:[.56,.87],to:[.66,.96],offset:7600,pause:3400,travel:8100},
 {key:"rage",from:[.74,.91],to:[.90,.88],offset:11800,pause:2900,travel:8300},
];
export function hallActors(ms:number,reduced=false){
 return hallPatrols.map(p=>{
  const period=2*(p.pause+p.travel),t=reduced?0:((Math.max(0,ms)+p.offset)%period),leg=t>=p.pause+p.travel?1:0,lt=t-leg*(p.pause+p.travel);
  const walking=!reduced&&lt>=p.pause,progress=walking?Math.min(1,(lt-p.pause)/p.travel):0;
  // Soft acceleration and deceleration at both ends, uninterrupted mid-path speed.
  const eased=progress*progress*(3-2*progress);
  const q=leg?1-eased:eased;
  const x=p.from[0]+(p.to[0]-p.from[0])*q,y=p.from[1]+(p.to[1]-p.from[1])*q;
  const a=leg?p.to:p.from,b=leg?p.from:p.to;
  // Rest facing the direction of the previous walk; turn only when starting the next one.
  const direction=reduced?0:walking?eventFacing({x:a[0],y:a[1]},{x:b[0],y:b[1]},0):eventFacing({x:b[0],y:b[1]},{x:a[0],y:a[1]},0);
  const pose=walking?"walk":"idle";
  return {key:p.key,x,y,direction,pose,frame:spriteFrame(pose,walking?(lt-p.pause)*hallWalkRate:lt*hallIdleRate,reduced)};
 })
}
/** Keep every character within the width. Wider slots crop architecture above the floor;
 * narrower slots allow gentle vertical fit (up to 20%) rather than cutting off either patrol lane. */
export function hallRect(width:number,height:number,aspect:number){
 const w=Math.max(0,width),h=Math.max(0,height),a=aspect>0?aspect:1.5;
 const naturalHeight=w/a;
 const artHeight=Math.max(naturalHeight,Math.min(h,naturalHeight*1.2));
 return {x:0,y:artHeight<h?(h-artHeight)/2:h-artHeight,width:w,height:artHeight};
}
