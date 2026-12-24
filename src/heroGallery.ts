// Read-only presentation metadata. Source stats and skills remain the existing engine.
import {roster,unitStats} from "./hex.js";
import {heroTree,type TreeNode} from "./heroTree.js";
import {branchNodes,type HeroBuild} from "./growth.js";
export const radarAxes=[["hp","生命"],["atk","物攻"],["matk","法攻"],["def","物防"],["mdef","法防"],["spd","速度"],["mov","移动"],["rng","射程"],["vis","视野"]] as const;
export const radarMax=radarAxes.map(([k])=>Math.max(...roster.filter(h=>h.id!=="wolf").map(h=>h[k])));
export function galleryStats(id:number,build?:HeroBuild){return unitStats({id,build});}
export const directionLabels=["南","西南","西","西北","北","东北","东","东南"];
export const coreRanges:Record<number,number>={0:3,1:3,2:3,3:3,4:1,5:0,6:1,7:3,9:1,10:2,11:3,12:1};
export type Axial={q:number;r:number};
export const hexDist=(a:Axial,b:Axial={q:0,r:0})=>Math.max(Math.abs(a.q-b.q),Math.abs(a.r-b.r),Math.abs(a.q-b.q+a.r-b.r));
export const hexArea=(p:Axial,radius:number)=>Array.from({length:2*radius+1},(_,i)=>i-radius).flatMap(q=>Array.from({length:2*radius+1},(_,i)=>i-radius).filter(r=>hexDist({q,r})<=radius).map(r=>({q:p.q+q,r:p.r+r})));
export const keyOf=(p:Axial)=>p.q+","+p.r;
export const skillNodes=(id:number)=>{const t=heroTree(id);return [...t.trunk.filter(n=>n.kind!=="points"),...t.routes.flatMap(r=>r.nodes)]};
type Shape="single"|"area"|"self"|"ball"|"line"|"pair"|"burrow";
export function skillGeometry(id:number,node:TreeNode,axis=0,build?:HeroBuild){
 if(node.kind==="passive"||node.kind==="points")return null;
 let range=node.range??0,radius=0,shape:Shape="single",note="";
 if(node.kind==="core"){
  range=coreRanges[id];
  if(id===2){radius=1;shape="area";note="森林内施法距离可增至4格。"}
  if(id===3){if(build?.route===0&&build.level>=4)range=4;note="引力示意；斥力仅作用于相邻敌人。"}
  if(id===0)note="最多选择3名敌人；觉醒后可选4名。";
  if(id===5)shape="self";
  if(id===9&&build?.route===0&&build.level>=6)range=2;
  if(id===12&&build?.route===0&&build.level>=4)range=2;
 }else if(node.route!==undefined){
  const n=branchNodes[id].find(b=>b.route===node.route&&b.level===node.level)!;
  if(n.target==="self"){
   range=0;shape="self";
   radius=id===3&&n.route===0&&n.level===6||id===6&&n.level===8||id===7&&n.level===8||id===9&&n.route===0&&n.level===8?2:id===4?(n.level===8||build?.route===1&&build.level>=6?2:1):0;
  }else if(n.target==="area"){shape="area";radius=id===3&&n.route===1||id===7&&n.level===8?2:1}
  else if(n.target==="ball")shape="ball";
  else if(n.target==="line")shape="line";
  else if(n.target==="double"||n.target==="pairCells"){shape="pair";note="示意两处目标；实战须分别验证合法性。"}
  else if(n.target==="burrow"){shape="burrow";range=1;note="以示意出洞格为中心，必须从完工洞口出地。"}
 }
 const origin={q:0,r:0},target={q:Math.min(range,2),r:0},dirs=[[1,0],[0,1],[-1,1]];
 const a=dirs[axis%3],b=dirs[(axis+1)%3];
 const affected=shape==="ball"?[-1,0,1].flatMap(i=>[-1,0,1].map(j=>({q:target.q+i*a[0]+j*b[0],r:target.r+i*a[1]+j*b[1]}))):shape==="line"?[-1,0,1].map(i=>({q:Math.max(0,target.q-1)+i*a[0],r:i*a[1]})):shape==="pair"?[target,{q:0,r:range}]:shape==="self"?hexArea(origin,radius):shape==="area"?hexArea(target,radius):[target];
 return {range,shape,note,origin,target,affected,cast:hexArea(origin,range)};
}
