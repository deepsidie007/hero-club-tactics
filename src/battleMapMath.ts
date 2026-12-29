import {aimRange,gearOf,hasGear,unused,penetration,isMagic,isSpell,skillCost,stepCost} from "./equipment.js";
import { HexGeometry } from "./OpenCivHexGeometry.js";
import { map } from "./catalog.js";
import { distance, ray, roster, view, costs,ballCells,lineCells,unitStats,attackStat,unitLevel } from "./hex.js";
import {activeBranch,hasNode,attacks,unpackTargets,packTargets} from "./growth.js";
import {totalShield} from "./status310.js";
import { damage } from "./rules.js";
import {mapDef,extendedTiles,onBoard,type MapId,wallAt,getFeature,terrainDefense,heightMultiplier,conceal} from "./mapFeatures.js";

// Axial game coordinates remain the authoritative tile identifiers.
// Adapt the original OpenCiv odd-row projection, including negative rows.
export function center(q: number, r: number) {
  const [x, y] = HexGeometry.cubeToGrid({ x:q, y:-q-r, z:r });
  return { x: 64*x + 32*(y & 1), y:50*y };
}
export const centers = map.tiles.map(t=>center(t.q,t.r));
export const allCenters=extendedTiles.map(t=>center(t.q,t.r));
export type MapBounds={x:number;y:number;w:number;h:number};
function measure(points:typeof centers):MapBounds{
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
 return {x:Math.min(...xs)-42,y:Math.min(...ys)-42,w:Math.max(...xs)-Math.min(...xs)+84,h:Math.max(...ys)-Math.min(...ys)+84};
}
export const bounds=measure(centers);
const largeBounds=measure(allCenters);
export const boundsFor=(id:MapId)=>measure(mapDef(id).tiles.flatMap((t,k)=>onBoard(id,k)?[allCenters[k]]:[]));
export function viewportBounds(b:MapBounds,ratio:number):MapBounds{
 const w=Math.max(b.w,b.h*Math.max(.1,ratio)),h=Math.max(b.h,b.w/Math.max(.1,ratio));
 return {x:b.x-(w-b.w)/2,y:b.y-(h-b.h)/2,w,h};
}
export type Camera = {x:number;y:number;zoom:number};
export const fitCamera: Camera = {x:bounds.x,y:bounds.y,zoom:1};
export function zoomAt(c:Camera,factor:number,ax=.5,ay=.5,b:MapBounds=bounds):Camera {
  const z=Math.max(.65,Math.min(4.5,c.zoom*factor));
  return {zoom:z,x:c.x+b.w*ax*(1/c.zoom-1/z),y:c.y+b.h*ay*(1/c.zoom-1/z)};
}
export function clampCamera(c:Camera,b:MapBounds=bounds):Camera {
  // Keep part of the map visible even when the player drags too far.
  const w=b.w/c.zoom,h=b.h/c.zoom;
  return {...c,x:Math.max(b.x-w*.75,Math.min(b.x+b.w-w*.25,c.x)),
    y:Math.max(b.y-h*.75,Math.min(b.y+b.h-h*.25,c.y))};
}
export type BattleView=ReturnType<typeof view>;
export const tileOf=(s:BattleView,k:number)=>mapDef(s.mapId).tiles[k];
const blocks=(s:BattleView,k:number)=>wallAt(s,k)||tileOf(s,k)?.terrain==="山地";
const hasCellSight=(s:BattleView,k:number)=>onBoard(s.mapId,k)&&s.units.some(v=>v.side===s.side&&!v.under&&distance(v.pos,k)<=unitStats(v).vis+Number(tileOf(s,v.pos).terrain==="山地")&&(!conceal(tileOf(s,k).terrain)||distance(v.pos,k)<=1));
function wallBuildHint(s:BattleView,u:BattleView["units"][number],k:number,range:number){const cell=tileOf(s,k),f=getFeature(s,k);return !!cell?.ap&&!cell.spawn&&!cell.zone&&!visibleUnit(s,k)&&!s.holes.some(h=>h.pos===k)&&(!f||f.owner===u.id&&!f.hp)&&distance(u.pos,k)<=range&&hasCellSight(s,k)&&!ray(u.pos,k).some(z=>blocks(s,z));}
export function visibleUnit(s:BattleView,k:number){return s.units.find(u=>u.pos===k&&!u.under)}
export function moveHint(s:BattleView,k:number){
  const u=s.units.find(u=>u.id===s.actor),t=tileOf(s,k);
  if(!u||!t||s.turn!==s.side||s.winner||u.under||u.root||u.gearAim||u.moves<1||!t.ap||wallAt(s,k)||u.ap<stepCost(u,t.ap,t.terrain==="山地"&&tileOf(s,u.pos).terrain!=="山地",s.round,u.extraMoveAP)||
    distance(u.pos,k)!==1||visibleUnit(s,k)||s.holes.some(h=>h.pos===k)||
    (t.spawn&&t.spawn!==(s.side===1?"blue":"red")))return false;
  if(u.taunt){
    const iron=s.units.find(x=>x.id===0);
    if(iron&&distance(k,iron.pos)>=distance(u.pos,iron.pos))return false;
  }
  return true;
}
export function attackHint(s:BattleView,k:number){
  const u=s.units.find(u=>u.id===s.actor),t=visibleUnit(s,k);
  if(!u||!tileOf(s,k)||u.under||s.turn!==s.side||s.winner||u.hit||u.ap<2||
    u.protection||u.skip===s.round||tileOf(s,u.pos).spawn||distance(u.pos,k)>aimRange(u,unitStats(u).rng))return false;
  const enemy=3-u.side;
  if(wallAt(s,k))return !u.taunt&&!ray(u.pos,k).some(z=>blocks(s,z)||visibleUnit(s,z)?.side===enemy);
  const hole=s.holes.find(h=>h.pos===k);
  if(hole)return s.holeSide!==null&&u.side!==s.holeSide&&!u.taunt&&!ray(u.pos,k).some(z=>blocks(s,z)||visibleUnit(s,z)?.side===s.holeSide);
  return !!t&&u.side!==t.side&&!t.protection&&!tileOf(s,t.pos).spawn&&(!u.taunt||t.id===0)&&
    !ray(u.pos,k).some(z=>blocks(s,z)||visibleUnit(s,z)?.side===t.side);
}
export function interactHint(s:BattleView,k:number){
  const u=s.units.find(u=>u.id===s.actor),f=getFeature(s,k);
  if(!u||!f||s.turn!==s.side||s.winner||u.pos!==k||u.interacted||u.ap<2||u.taunt||u.under||u.protection||u.id===8)return false;
  if(f.kind==="portal")return !u.root&&f.link!==undefined&&!visibleUnit(s,f.link)&&!s.holes.some(h=>h.pos===f.link)&&!wallAt(s,f.link);
  return f.kind==="spring"&&(f.readyRound??1)<=s.round&&u.hp<unitStats(u).hp;
}
export function damageHint(s:BattleView,k:number){
  if(!attackHint(s,k))return null;
  const u=s.units.find(u=>u.id===s.actor)!,t=visibleUnit(s,k);
  if(!t)return null;
  const a=unitStats(u),b=unitStats(t),magic=isMagic(u.id);
  const terrain=tileOf(s,k).terrain;
  const partner=s.units.find(x=>x.id===1);
  const combo=u.id===8&&hasNode(u,0,6)&&partner&&!partner.protection&&distance(partner.pos,k)<=unitStats(partner).rng&&!ray(partner.pos,k).some(z=>blocks(s,z)||visibleUnit(s,z)?.side===t.side)?2:0;
  const extra=(u.id===8&&hasNode(u,0,4)&&t.id!==8?1.3+(hasNode(u,0,8)&&t.hp<b.hp/2?.15:0):1)*(u.id===4&&u.hunt&&hasNode(u,0,6)?(t.hp<b.hp/2?1.4:1.3):1)*(s.zones?.some(z=>z.kind==="wood"&&z.side===t.side&&z.cells.includes(k))?.85:1);
  const pen=penetration(u,magic,true,distance(u.pos,k));
  const raw=damage(attackStat(u,magic)+combo,u.hp,a.hp,
    (magic?Math.max(0,b.mdef-(t.magicBreak?2:0)):b.def),pen.percent,pen.flat,terrainDefense(terrain),extra*(u.tauntWeak?.7:1)*(t.tauntVulnerable?1.2:1)*(u.id===5&&hasNode(u,0,6)&&t.hp<b.hp/2?1.15:1)*(t.id===5&&hasNode(t,1,6)&&t.hp<b.hp/2?.85:1)*heightMultiplier(s.mapId,tileOf(s,u.pos).terrain,terrain));
  const shield=totalShield({...t,wards:t.wards.filter(w=>!w.magicOnly||magic)})+(hasGear(t,"铁壁4")&&unused(t,"铁壁4")?5:0);
  return {min:Math.min(t.hp,Math.max(0,(raw===0?0:Math.max(1,Math.floor(raw*.95)))-shield)),max:Math.min(t.hp,Math.max(0,(raw===0?0:Math.max(1,Math.floor(raw*1.05*(gearOf(u).bonus.crit>0?1.5:1))))-shield))};
}
// Only compare already visible units. A unit disappearing can mean fog, never infer death.
export function hpChanges(before:BattleView,after:BattleView){
  if(after.version!==before.version+1||after.side!==before.side)return [];
  return after.units.flatMap(u=>{
    const old=before.units.find(v=>v.id===u.id);
    return old&&old.hp!==u.hp?[{id:u.id,amount:u.hp-old.hp}]:[];
  });
}

export function skillHint(s:BattleView,k:number){
  const u=s.units.find(u=>u.id===s.actor),cell=tileOf(s,k);
  if(!u||!cell||!onBoard(s.mapId,k)||s.turn!==s.side||s.winner||u.under||u.id===8||unitLevel(u)<2||u.cd||
      u.ap<skillCost(u,costs[u.id],isSpell(u.id)))return false;
  const t=visibleUnit(s,k),dist=distance(u.pos,k),r=u.id;
  const open=!!cell.ap&&!cell.spawn&&!t&&!getFeature(s,k)&&!s.holes.some(h=>h.pos===k);
  const enemy=!!t&&t.side!==u.side&&t.id!==8&&!t.protection&&!cell.spawn;
  if(r===0)return enemy&&dist<=3;
  if([1,6,11].includes(r))return enemy&&!u.hit&&!u.protection&&!tileOf(s,u.pos).spawn&&(!u.taunt||t!.id===0)&&dist<=(r===6?1:3)&&
      !ray(u.pos,k).some(z=>blocks(s,z)||visibleUnit(s,z)?.side===t!.side);
  if(r===2)return dist<=(conceal(tileOf(s,u.pos).terrain)?4:3);
  if(r===3)return !u.root&&!!t&&t.id!==u.id&&t.id!==8&&!t.protection&&!cell.spawn&&dist<=(hasNode(u,0,4)?4:3);
  if(r===4)return open&&dist===1&&s.holes.length<2;
  if(r===5)return k===u.pos&&!u.rage;
  if(r===9)return !!t&&t.id!==8&&t.side===u.side&&dist<=(hasNode(u,0,6)?2:1)&&!ray(u.pos,k).some(z=>blocks(s,z));
  if(r===10)return !u.root&&!u.taunt&&!u.protection&&!u.gearAim&&dist>=1&&dist<=2&&!!cell.ap&&!cell.spawn&&!t&&!wallAt(s,k)&&!s.holes.some(h=>h.pos===k)&&!ray(u.pos,k).some(z=>blocks(s,z))&&s.units.some(v=>v.side===u.side&&distance(v.pos,k)<=unitStats(v).vis+Number(tileOf(s,v.pos).terrain==="山地")&&(!conceal(cell.terrain)||distance(v.pos,k)<=1));
  if(r===12)return !u.protection&&!u.taunt&&!(u.branchCd[8]&&hasNode(u,0,8))&&!s.objects.some(f=>f.owner===u.id&&f.hp)&&wallBuildHint(s,u,k,hasNode(u,0,4)?2:1);
  return !!t&&t.side===u.side&&t.id!==8&&dist<=3&&!ray(u.pos,k).some(z=>blocks(s,z));
}

export function branchHint(s:BattleView,k:number,level:number){
 const u=s.units.find(u=>u.id===s.actor);if(!u||s.turn!==s.side||s.winner)return false;
 const n=activeBranch(u,level);if(!n||u.branchCd?.[level]||u.ap<skillCost(u,n.ap!,isSpell(u.id))||u.under&&n.target!=="burrow")return false;
 if(u.root&&(u.id===0||u.id===3&&n.route===1||n.target==="burrow"))return false;
 if(attacks(n)&&(u.hit||u.protection||u.skip===s.round||tileOf(s,u.pos).spawn))return false;
 if(u.id===2&&level===4&&n.route===0&&u.moved)return false;
 const legal=(k:number,origin=u.pos,range=n.range??1)=>{const t=visibleUnit(s,k);return !!t&&t.side!==u.side&&t.id!==8&&!u.protection&&!t.protection&&!tileOf(s,k)?.spawn&&(!u.taunt||t.id===0)&&distance(origin,k)<=range&&!ray(origin,k).some(z=>blocks(s,z)||visibleUnit(s,z)?.side===t.side);};
 if(u.id===11&&((n.route===0&&(u.branchCd[6]||u.branchCd[8]))||(n.route===1&&(u.branchCd[4]||u.branchCd[8]||s.zones.some(z=>z.kind==="fire"&&z.side===u.side)))))return false;
 if(n.target==="structure"){const f=getFeature(s,k);return !!f&&f.owner===u.id&&!!f.hp&&f.hp<(f.maxHP??0)&&distance(u.pos,k)<=2&&!ray(u.pos,k).some(z=>blocks(s,z));}
 if(n.target==="pairCells"){const [a,b]=unpackTargets(k);return a!==b&&!u.cd&&!u.taunt&&!u.protection&&!s.objects.some(f=>f.owner===u.id&&f.hp)&&[a,b].every(p=>wallBuildHint(s,u,p,2));}
 if(n.target==="line"){const [center,axis]=unpackTargets(k),cs=lineCells(s.mapId,center,axis);return !u.taunt&&cs.length===3&&cs.every(p=>distance(u.pos,p)<=3)&&!ray(u.pos,center).some(z=>blocks(s,z));}
 if(u.id===12&&level===4&&n.route===1&&wallAt(s,k)){const f=getFeature(s,k);return f?.owner!==u.id&&!u.taunt&&distance(u.pos,k)<=3&&!ray(u.pos,k).some(z=>blocks(s,z));}
 if(n.target==="self")return k===u.pos&&!(u.id===5&&level===8&&u.hp<=1);
 if(u.id===3&&n.route===1&&(u.branchCd[4]||u.branchCd[8]||s.zones?.some(z=>z.kind==="ball"&&z.side===u.side)))return false;
 if(n.target==="ball"){if(!Number.isInteger(k)||k<0)return false;const [center,axis]=unpackTargets(k);return !!tileOf(s,center)&&axis<3&&distance(u.pos,center)<=n.range!&&!tileOf(s,u.pos).spawn&&ballCells(s.mapId,center,axis).length>0;}
 if(n.target==="area")return onBoard(s.mapId,k)&&!!tileOf(s,k)&&!tileOf(s,u.pos).spawn&&distance(u.pos,k)<=n.range!;
 if(n.target==="ally"){const t=visibleUnit(s,k);return !!t&&t.side===u.side&&t.id!==8&&distance(u.pos,k)<=n.range!&&!ray(u.pos,k).some(z=>blocks(s,z));}
 if(n.target==="double"||n.target==="burrow"){if(!Number.isInteger(k)||k<0||k>=65536)return false;const [a,b]=unpackTargets(k);
  if(!tileOf(s,a)||!tileOf(s,b))return false;
  if(n.target==="double")return legal(a)&&legal(b);
  return !!u.under&&!u.root&&!u.exited&&!!tileOf(s,a).ap&&!tileOf(s,a).spawn&&!wallAt(s,a)&&!visibleUnit(s,a)&&!s.holes.some(h=>h.pos===a)&&s.holes.some(h=>h.done&&distance(h.pos,a)===1)&&legal(b,a,1);
 }
 return legal(k);
}

// Presentation only. Uses the filtered view; never simulates an authoritative
// action against hidden units. Packed skills retain their normal target picker.
export function castCandidates(s:BattleView,level:number,axis=0){
 const u=s.units.find(x=>x.id===s.actor);if(!u||s.turn!==s.side||s.winner)return [];
 const n=level?activeBranch(u,level):undefined;
 if(level&&!n)return [];
 return mapDef(s.mapId).tiles.flatMap((_,k)=>{
  if(!onBoard(s.mapId,k))return [];
  if(!n)return skillHint(s,k)?[k]:[];
  if(n.target==="ball"||n.target==="line")return branchHint(s,packTargets(k,axis),level)?[k]:[];
  if(n.target==="double"||n.target==="burrow")return s.units.some(t=>t.pos>=0&&branchHint(s,packTargets(k,t.pos),level))?[k]:[];
  if(n.target==="pairCells")return mapDef(s.mapId).tiles.some((_,p)=>onBoard(s.mapId,p)&&branchHint(s,packTargets(k,p),level))?[k]:[];
  return branchHint(s,k,level)?[k]:[];
 });
}
export function castArea(s:BattleView,level:number,k:number,axis=0,second=-1){
 const u=s.units.find(x=>x.id===s.actor);if(!u||!onBoard(s.mapId,k))return [];
 const area=(p:number,r:number)=>mapDef(s.mapId).tiles.flatMap((_,z)=>onBoard(s.mapId,z)&&distance(p,z)<=r?[z]:[]);
 if(!level)return skillHint(s,k)?u.id===2?area(k,1):[k]:[];
 const n=activeBranch(u,level);if(!n)return [];
 if(["double","burrow","pairCells"].includes(n.target??"")&&(second<0||!branchHint(s,packTargets(k,second),level))){
  const possible=n.target==="pairCells"?mapDef(s.mapId).tiles.flatMap((_,p)=>onBoard(s.mapId,p)?[p]:[]):s.units.filter(t=>t.pos>=0&&!t.under&&t.id!==8&&t.side!==s.side).map(t=>t.pos);
  second=possible.find(p=>branchHint(s,packTargets(k,p),level))??-1;
 }
 const packed=n.target==="ball"||n.target==="line"?packTargets(k,axis):["double","burrow","pairCells"].includes(n.target??"")?second>=0?packTargets(k,second):-1:k;
 if(packed<0||!branchHint(s,packed,level))return [];
 if(n.target==="ball")return ballCells(s.mapId,k,axis);
 if(n.target==="line")return lineCells(s.mapId,k,axis).filter(p=>onBoard(s.mapId,p));
 if(n.target==="area")return area(k,u.id===3&&n.route===1||u.id===7&&level===8?2:1);
 if(n.target==="self"){
  const radius=u.id===3&&n.route===0&&level===6||u.id===6&&level===8||u.id===7&&level===8||u.id===9&&n.route===0&&level===8?2:u.id===4?(level===8||hasNode(u,1,6)?2:1):0;
  return area(k,radius);
 }
 return ["double","burrow","pairCells"].includes(n.target??"")?[...new Set([k,second])]:[k];
}
// Direct-hit estimates only, excluding reflection, later ticks, collision,
// chained hits and damage sharing (including potentially concealed supporters).
export function skillDamageHint(s:BattleView,k:number,level=0){
 const u=s.units.find(x=>x.id===s.actor),t=visibleUnit(s,k);
 if(!u||!t||t.side===u.side)return null;
 const n=level?activeBranch(u,level):undefined;
 if(level?(!n||n.target!=="enemy"||!branchHint(s,k,level)):!skillHint(s,k))return null;
 const a=unitStats(u),b=unitStats(t),low=t.hp<b.hp/2;
 let mult=0,flat=0;
 if(!level)mult=u.id===1?1:u.id===6?1.2:u.id===11?1.1:0;
 else if(u.id===0){mult=level===8?1.8:1.3;flat=level===4&&hasNode(u,1,6)?2:0;}
 else if(u.id===2)mult=level===4?1.5:low?2.3:2;
 else if(u.id===5)mult=level===4?1.5:low?2.5:2;
 else if(u.id===9&&n?.route===1){if(level===8)return null;mult=hasNode(u,1,6)?1.5:1.4;}
 else if(u.id===10&&n?.route===1)mult=level===4?1.2:1.7; // isolation depends on hidden neighbors: omit route 0
 else if(u.id===12&&n?.route===1){mult=level===4?1.3:1.6;flat=level===4?2:0;}
 if(!mult)return null;
 const magic=isMagic(u.id),pen=penetration(u,magic,false,distance(u.pos,k),flat);
 const raw=damage(attackStat(u,magic),u.hp,a.hp,(magic?Math.max(0,b.mdef-(t.magicBreak?2:0)):b.def),pen.percent,pen.flat,terrainDefense(tileOf(s,k).terrain),mult*(s.zones?.some(z=>z.kind==="wood"&&z.side===t.side&&z.cells.includes(k))?.85:1)*(u.tauntWeak?.7:1)*(t.tauntVulnerable?1.2:1)*(u.id===5&&hasNode(u,0,6)&&low?1.15:1)*(t.id===5&&hasNode(t,1,6)&&low?.85:1)*heightMultiplier(s.mapId,tileOf(s,u.pos).terrain,tileOf(s,k).terrain));
 const shield=totalShield({...t,wards:t.wards.filter(w=>!w.magicOnly||magic)})+(hasGear(t,"铁壁4")&&unused(t,"铁壁4")?5:0);
 const hp=(f:number)=>Math.min(t.hp,Math.max(0,(raw===0?0:Math.max(1,Math.floor(raw*f)))-shield));
 return {min:hp(.95),max:hp(1.05)};
}
