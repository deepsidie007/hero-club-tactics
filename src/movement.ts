// Deterministic bounded routing on the same fog-filtered player view as the UI.
// It predicts AP and known MOV reductions; the authority rechecks each step.
import {distance,unitStats,type view} from "./hex.js";
import {hasGear,stepCost,unused} from "./equipment.js";
import {mapDef,onBoard,wallAt,getFeature,type MapId} from "./mapFeatures.js";
import {strongestSlow} from "./status310.js";
type View=ReturnType<typeof view>;
export type MoveRoute={path:number[];ap:number;steps:number;remainingMov:number;hazards:number};
type Search=MoveRoute & {pos:number;penalty:number;climb:boolean};
const cache=new Map<MapId,number[][]>();
function neighbors(id:MapId){
 let result=cache.get(id);if(!result){const tiles=mapDef(id).tiles;result=tiles.map((_,p)=>tiles.flatMap((_,k)=>onBoard(id,k)&&distance(p,k)===1?[k]:[]));cache.set(id,result);}return result;
}
function setup(s:View){
 const u=s.units.find(x=>x.id===s.actor);
 if(!u||s.turn!==s.side||s.winner||u.pos<0||u.under||u.root||u.gearAim||u.moves<1)return null;
 const board=mapDef(s.mapId).tiles,adj=neighbors(s.mapId),base=unitStats(u).mov;
 const occupied=new Set(s.units.filter(x=>!x.under&&x.id!==u.id).map(x=>x.pos)),holes=new Set(s.holes.map(h=>h.pos));
 const iron=u.taunt?s.units.find(x=>x.id===0):undefined;
 const start:Search={pos:u.pos,path:[],ap:0,steps:0,remainingMov:u.moves,hazards:0,penalty:u.movePenalty,climb:!unused(u,"上坡",s.round)};
 function step(cur:Search,k:number):Search|null{
  if(cur.remainingMov<=0||(cur.steps>0&&cur.ap>=u!.ap)||!Number.isInteger(k)||!adj[cur.pos]?.includes(k))return null;
  const t=board[k];
  if(!t.ap||k===u!.pos||cur.path.includes(k)||occupied.has(k)||holes.has(k)||wallAt(s,k)||t.spawn&&t.spawn!==(s.side===1?"blue":"red")||iron&&distance(k,iron.pos)>=distance(cur.pos,iron.pos))return null;
  const uphill=t.terrain==="山地"&&board[cur.pos].terrain!=="山地";
  const gear={...u!,gearFree:cur.steps===0&&u!.gearFree,gearEscape:cur.steps===0&&u!.gearEscape,gearUsed:{...u!.gearUsed,...(cur.climb?{"上坡":s.round}:{})}};
  const cost=stepCost(gear,t.ap,uphill,s.round,cur.steps===0?u!.extraMoveAP:0);
  if(cur.ap+cost>u!.ap)return null;
  const zones=s.zones.filter(z=>z.cells.includes(k));
  const penalty=Math.max(cur.penalty,strongestSlow(u!),...zones.map(z=>z.kind==="ball"?1:z.side===u!.side?0:["gravity","ice"].includes(z.kind)?2:z.kind==="wood"?1:0));
  const extra=Math.max(0,Math.min(Math.max(0,base-1),penalty)-Math.min(Math.max(0,base-1),cur.penalty));
  const hazards=cur.hazards+Number(getFeature(s,k)?.kind==="trap")+Number(zones.some(z=>z.kind==="fire"&&z.side!==u!.side));
  return {pos:k,path:[...cur.path,k],ap:cur.ap+cost,steps:cur.steps+1,remainingMov:Math.max(0,cur.remainingMov-1-extra),hazards,penalty,climb:cur.climb||(!gear.gearFree&&uphill&&hasGear(u!,"上坡"))};
 }
 return {start,step,adj};
}
const toRoute=(cur:Search):MoveRoute=>({path:cur.path,ap:cur.ap,steps:cur.steps,remainingMov:cur.remainingMov,hazards:cur.hazards});
export function validateMovePath(s:View,path:unknown):MoveRoute|null{
 if(!Array.isArray(path)||!path.length||path.length>32)return null;
 const ctx=setup(s);if(!ctx)return null;
 let cur=ctx.start;for(const k of path){const next=ctx.step(cur,k);if(!next)return null;cur=next;}return toRoute(cur);
}
export function nextMoveSteps(s:View,path:number[]):Map<number,MoveRoute>{
 const out=new Map<number,MoveRoute>(),ctx=setup(s);if(!ctx)return out;
 let cur=ctx.start;for(const k of path){const next=ctx.step(cur,k);if(!next)return out;cur=next;}
 for(const k of ctx.adj[cur.pos]??[]){const next=ctx.step(cur,k);if(next)out.set(k,toRoute(next));}return out;
}
// Pure hypothetical view; never calculate fresh sight or resolve randomness.
export function projectedMove(s:View,r:MoveRoute):View|null{
 const u=s.units.find(x=>x.id===s.actor);if(!u||u.ap-r.ap<=0)return null;
 return {...s,units:s.units.map(x=>x.id===u.id?{...x,pos:r.path.at(-1)!,ap:u.ap-r.ap,moves:r.remainingMov,moved:true,movedCount:u.movedCount+r.steps,extraMoveAP:0,gearFree:false,gearEscape:false}:x)};
}
export function movementRoutes(s:View):Map<number,MoveRoute>{
 const out=new Map<number,MoveRoute>(),ctx=setup(s);if(!ctx)return out;
 const q=[ctx.start],best=new Map<string,number>();
 const cmp=(a:MoveRoute,b:MoveRoute)=>a.ap-b.ap||a.steps-b.steps||a.hazards-b.hazards||b.remainingMov-a.remainingMov;
 while(q.length){
  q.sort((a,b)=>cmp(a,b)||a.pos-b.pos);const cur=q.shift()!;
  const key=[cur.pos,cur.remainingMov,cur.penalty,Number(cur.climb),cur.steps===0?0:1].join(":");
  const score=cur.ap*10000+cur.steps*100+cur.hazards;
  if((best.get(key)??Infinity)<=score)continue;best.set(key,score);
  if(cur.steps){const old=out.get(cur.pos);if(!old||cmp(cur,old)<0)out.set(cur.pos,toRoute(cur));}
  for(const k of ctx.adj[cur.pos]??[]){const next=ctx.step(cur,k);if(next)q.push(next);}
 }
 return out;
}
