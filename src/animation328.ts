// Presentation only: no combat rules or server state are changed.
import type {BattleEvent} from "./battleEvents.js";
export type AnimPose="idle"|"walk"|"attack"|"cast"|"hurt"|"death"|"still";
type Keyframe=readonly [ms:number,frame:number];
const timelines:Record<AnimPose,readonly Keyframe[]>={
 idle:[[0,0],[280,1],[560,0]],walk:[[0,2],[65,3],[130,4],[195,5]],
 attack:[[0,0],[75,6],[145,7],[215,8],[330,0]],
 cast:[[0,0],[80,9],[195,10],[400,0]],
 hurt:[[0,0],[120,11],[200,12],[345,0]],
 death:[[0,11],[120,13],[300,14]],still:[[0,0]]
};
export const playbackMs=(e:Pick<BattleEvent,"kind"|"lethal">)=>e.kind==="move"?280:e.kind==="strike"||e.kind==="trap"?(e.lethal?620:480):e.kind==="skill"?530:e.kind==="score"?650:e.kind==="appear"?480:360;
export function spriteFrame(pose:AnimPose,ms:number,reduced=false){
 if(reduced)return pose==="death"?14:pose==="attack"?7:pose==="cast"?10:pose==="hurt"?12:pose==="walk"?2:0;
 const t=Math.max(0,ms),time=pose==="idle"?t%840:pose==="walk"?t%260:t;
 return timelines[pose].reduce((frame,[at,next])=>time>=at?next:frame,0);
}
export const spriteAnchor=(size=64)=>({x:-size/2,y:11-size*37/40});
export function eventFacing(from:{x:number;y:number}|undefined,to:{x:number;y:number}|undefined,fallback:number){
 if(!from||!to||from.x===to.x&&from.y===to.y)return fallback;
 return (Math.round(Math.atan2(from.x-to.x,to.y-from.y)/(Math.PI/4))+8)%8;
}
export const themeColors=["#ffc770","#c9a4ff","#c9f58e","#bd9aff","#e6ba80","#ff7168","#9de486","#8bedff","#e4e3d0","#9fddff","#c6a5ed","#ff9a4d","#ffec8a"];
export const themeColor=(id?:number)=>id===undefined?"#ffdfae":themeColors[id]??"#ffdfae";
