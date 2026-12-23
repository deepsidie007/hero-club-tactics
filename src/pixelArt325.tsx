import React,{useEffect,useState} from "react";
import {roster} from "./hex";
const base="/art/v325/";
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
 if(!dx&&!dy)return fallback;
 return (Math.round(Math.atan2(-dx,dy)/(Math.PI/4))+8)%8;
}
export function Sprite({id,direction=0,pose="still",speed=1,x=-32,y=-41,size=64}:{id:number;direction?:number;pose?:Pose;speed?:number;x?:number;y?:number;size?:number}){
 const [tick,setTick]=useState(0),seq=frames[pose],animated=speed>0&&seq.length>1;
 useEffect(()=>{setTick(0);if(!animated||window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)return;
  let next=0;const timer=setInterval(()=>{next++;setTick(pose==="idle"||pose==="walk"?next%seq.length:Math.min(next,seq.length-1))},(pose==="idle"?280:pose==="walk"?45:pose==="cast"?180:pose==="death"?220:pose==="hurt"?100:120)/Math.max(1,speed));
  return()=>clearInterval(timer)
 },[pose,speed,animated]);
 const frame=seq[tick%seq.length]??seq[0];
 return <svg x={x} y={y} width={size} height={size} viewBox={`${frame*40} ${direction*40} 40 40`} overflow="hidden" pointerEvents="none" data-sprite-pose={pose} data-sprite-direction={direction} data-sprite-frame={frame}><image href={atlasHero(id)} x="0" y="0" width="600" height="320" className="pixel-art"/></svg>
}
export function TerrainArt({terrain,variant}:{terrain:string;variant:number}){
 const row=Math.max(0,terrainNames.indexOf(terrain));
 return <svg x="-32" y="-32" width="64" height="64" viewBox={`${(variant%3)*32} ${row*32} 32 32`} overflow="hidden" pointerEvents="none" data-terrain-art={terrain}><image href={base+"terrain.png"} width="96" height="192" className="pixel-art"/></svg>
}
export function ObjectArt({kind,size=54,x=-27,y=-31}:{kind:string;size?:number;x?:number;y?:number}){
 const col=objectNames.indexOf(kind);
 if(col<0)return null;
 return <svg x={x} y={y} width={size} height={size} viewBox={`${col*32} 0 32 32`} overflow="hidden" pointerEvents="none" data-object-art={kind}><image href={base+"objects.png"} width="224" height="32" className="pixel-art"/></svg>
}
