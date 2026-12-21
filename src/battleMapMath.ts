import { HexGeometry } from "./OpenCivHexGeometry.js";
import { map } from "./catalog.js";
import { distance, ray, roster, view, costs,unitStats,attackStat,unitLevel } from "./hex.js";
import {activeBranch,hasNode} from "./growth.js";
import { damage } from "./rules.js";
import {mapDef,extendedTiles,type MapId,wallAt,getFeature,terrainDefense,heightMultiplier,conceal} from "./mapFeatures.js";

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
export const boundsFor=(id:MapId)=>id==="frontier"?largeBounds:bounds;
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
const blocks=(s:BattleView,k:number)=>wallAt(s,k)||tileOf(s,k).terrain==="山地";
export function visibleUnit(s:BattleView,k:number){return s.units.find(u=>u.pos===k&&!u.under)}
export function moveHint(s:BattleView,k:number){
  const u=s.units.find(u=>u.id===s.actor),t=tileOf(s,k);
  if(!u||!t||s.turn!==s.side||s.winner||u.under||u.moves<1||!t.ap||wallAt(s,k)||u.ap<t.ap||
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
    u.protection||u.skip===s.round||tileOf(s,u.pos).spawn||distance(u.pos,k)>roster[u.id].rng)return false;
  const enemy=3-u.side;
  if(wallAt(s,k))return !u.taunt&&!ray(u.pos,k).some(z=>blocks(s,z)||visibleUnit(s,z)?.side===enemy);
  const hole=s.holes.find(h=>h.pos===k);
  if(hole)return u.side!==1&&!u.taunt&&!ray(u.pos,k).some(z=>blocks(s,z)||visibleUnit(s,z)?.side===1);
  return !!t&&u.side!==t.side&&!t.protection&&!tileOf(s,t.pos).spawn&&(!u.taunt||t.id===0)&&
    !ray(u.pos,k).some(z=>blocks(s,z)||visibleUnit(s,z)?.side===t.side);
}
export function interactHint(s:BattleView,k:number){
  const u=s.units.find(u=>u.id===s.actor),f=getFeature(s,k);
  if(!u||!f||s.turn!==s.side||s.winner||u.pos!==k||u.interacted||u.ap<2||u.taunt||u.under||u.protection||u.id===8)return false;
  if(f.kind==="portal")return f.link!==undefined&&!visibleUnit(s,f.link)&&!s.holes.some(h=>h.pos===f.link)&&!wallAt(s,f.link);
  return f.kind==="spring"&&(f.readyRound??1)<=s.round&&u.hp<unitStats(u).hp;
}
export function damageHint(s:BattleView,k:number){
  if(!attackHint(s,k))return null;
  const u=s.units.find(u=>u.id===s.actor)!,t=visibleUnit(s,k);
  if(!t)return null;
  const a=unitStats(u),b=unitStats(t),magic=[1,3,7,11,12].includes(u.id);
  const terrain=tileOf(s,k).terrain;
  const raw=damage(attackStat(u,magic),u.hp,a.hp,
    (magic?b.mdef:b.def)+3*Number(t.guard),0,0,terrainDefense(terrain),(u.tauntWeak?.7:1)*(t.tauntVulnerable?1.2:1)*(u.id===5&&hasNode(u,0,6)&&t.hp<b.hp/2?1.15:1)*(t.id===5&&hasNode(t,1,6)&&t.hp<b.hp/2?.85:1)*heightMultiplier(s.mapId,tileOf(s,u.pos).terrain,terrain));
  return {min:Math.max(0,(raw===0?0:Math.max(1,Math.floor(raw*.95)))-(t.shield??0)),max:Math.max(0,(raw===0?0:Math.max(1,Math.floor(raw*1.05)))-(t.shield??0))};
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
  if(!u||!cell||s.turn!==s.side||s.winner||u.under||u.id===8||unitLevel(u)<2||u.cd||
      u.ap<costs[u.id])return false;
  const t=visibleUnit(s,k),dist=distance(u.pos,k),r=u.id;
  const open=!!cell.ap&&!cell.spawn&&!t&&!getFeature(s,k)&&!s.holes.some(h=>h.pos===k);
  const enemy=!!t&&t.side!==u.side&&t.id!==8&&!t.protection&&!cell.spawn;
  if(r===0)return enemy&&dist<=3;
  if([1,6,9,11].includes(r))return enemy&&!u.hit&&!u.protection&&!tileOf(s,u.pos).spawn&&(!u.taunt||t!.id===0)&&dist<=(r===6?1:3)&&
      !ray(u.pos,k).some(z=>blocks(s,z)||visibleUnit(s,z)?.side===t!.side);
  if(r===2)return dist<=(conceal(tileOf(s,u.pos).terrain)?4:3);
  if(r===3)return !!t&&t.id!==u.id&&t.id!==8&&!t.protection&&!cell.spawn&&dist<=3;
  if(r===4)return open&&dist===1&&s.holes.length<2;
  if(r===5)return k===u.pos&&!u.rage;
  if(r===10)return k===u.pos&&(!u.guard||u.hp<unitStats(u).hp);
  return !!t&&t.side===u.side&&t.id!==8&&dist<=3&&!ray(u.pos,k).some(z=>blocks(s,z));
}

export function branchHint(s:BattleView,k:number,level:number){
 const u=s.units.find(u=>u.id===s.actor);if(!u||s.turn!==s.side||s.winner||u.under)return false;
 const n=activeBranch(u,level);if(!n||u.branchCd?.[level]||u.ap<n.ap!)return false;
 if(n.target==="self")return k===u.pos&&!(u.id===5&&level===8&&u.hp<=1);
 const t=visibleUnit(s,k);return !!t&&t.side!==u.side&&t.id!==8&&!u.hit&&!u.protection&&!t.protection&&!tileOf(s,u.pos).spawn&&!tileOf(s,k).spawn&&(!u.taunt||t.id===0)&&distance(u.pos,k)<=n.range!&&!(u.id===2&&level===4&&u.moved)&&!ray(u.pos,k).some(z=>blocks(s,z)||visibleUnit(s,z)?.side===t.side);
}
