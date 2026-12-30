import {idlePhase378,idleRate378} from "./artPolish378";
import React,{useEffect,useState} from "react";
import {roster} from "./hex";
import {spriteFrame,spriteAnchor,eventFacing} from "./animation328";
import {terrainSheet,objectSheet,type EnvironmentTheme} from "./environment329";
const heroBase="/art/v327/";
export const pixelHeroByKey=(key:string)=>heroBase+"heroes/"+key+".png";
export const pixelHero=(id:number)=>pixelHeroByKey(roster[id].id);
export const atlasHero=(id:number)=>heroBase+"atlas/"+roster[id].id+".png";
export const terrainNames=["平原","草丛","森林","山地","深水","桥梁"];
export const objectNames=["wall","rubble","portal","trap","spring","grass","altar"];
export type Pose="idle"|"walk"|"attack"|"cast"|"hurt"|"death"|"still";
const frames:Record<Pose,number[]>={idle:[0,0,1,0],walk:[2,3,4,5],attack:[6,7,8],cast:[9,10],hurt:[11,12],death:[13,14],still:[0]};
export const poseFrames=(pose:Pose)=>frames[pose];
// Screen projection: S, SW, W, NW, N, NE, E, SE.
export function facing(dx:number,dy:number,fallback=0){
 return eventFacing({x:0,y:0},{x:dx,y:dy},fallback);
}
export function Sprite({id,direction=0,pose="still",speed=1,x,y,size=64,staggerIdle=false}:{id:number;direction?:number;pose?:Pose;speed?:number;x?:number;y?:number;size?:number;staggerIdle?:boolean}){
 const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches||speed===0;
 const [frame,setFrame]=useState(()=>spriteFrame(pose,0,reduced));
 useEffect(()=>{
  const start=performance.now(),phase=staggerIdle&&pose==="idle"?idlePhase378(id):0,rate=staggerIdle&&pose==="idle"?idleRate378:1;setFrame(spriteFrame(pose,phase,reduced));
  if(reduced||pose==="still")return;
  const timer=setInterval(()=>{const t=(performance.now()-start)*Math.max(1,speed);setFrame(spriteFrame(pose,phase+t*rate));if(pose!=="idle"&&pose!=="walk"&&t>=420)clearInterval(timer)},25);
  return()=>clearInterval(timer)
 },[pose,speed,reduced,id,staggerIdle]);
 const anchor=spriteAnchor(size);
 return <svg x={x??anchor.x} y={y??anchor.y} width={size} height={size} viewBox={`${frame*40} ${direction*40} 40 40`} overflow="hidden" pointerEvents="none" data-sprite-pose={pose} data-sprite-direction={direction} data-sprite-frame={frame} data-sprite-anchor="20,37"><image href={atlasHero(id)} x="0" y="0" width="600" height="320" className="pixel-art"/></svg>
}

export function TerrainArt({terrain,variant,theme="river"}:{terrain:string;variant:number;theme?:EnvironmentTheme}){
 const row=Math.max(0,terrainNames.indexOf(terrain));
 return <svg x="-32" y="-32" width="64" height="64" viewBox={`${(variant%6)*64} ${row*64} 64 64`} overflow="hidden" pointerEvents="none" data-terrain-art={terrain}><image href={terrainSheet(theme)} width="384" height="384" className="pixel-art"/></svg>
}
const objectColumns=[...objectNames,"wallDamaged","wallCritical","altarCore"];
export function ObjectArt({kind,size=54,x=-27,y=-31}:{kind:string;size?:number;x?:number;y?:number}){
 const col=objectColumns.indexOf(kind);
 if(col<0)return null;
 return <svg x={x} y={y} width={size} height={size} viewBox={`${col*64} 0 64 64`} overflow="hidden" pointerEvents="none" data-object-art={kind==="altarCore"?"altar":kind.startsWith("wall")?"wall":kind} data-object-variant={kind}><image href={objectSheet} width="640" height="64" className="pixel-art"/></svg>
}
