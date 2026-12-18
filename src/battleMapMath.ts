import { HexGeometry } from "./OpenCivHexGeometry.js";
import { map } from "./catalog.js";
import { distance, ray, roster, view } from "./hex.js";
import { damage } from "./rules.js";

// Axial game coordinates remain the authoritative tile identifiers.
// Adapt the original OpenCiv odd-row projection, including negative rows.
export function center(q: number, r: number) {
  const [x, y] = HexGeometry.cubeToGrid({ x:q, y:-q-r, z:r });
  return { x: 64*x + 32*(y & 1), y:50*y };
}
export const centers = map.tiles.map(t=>center(t.q,t.r));
const xs=centers.map(p=>p.x),ys=centers.map(p=>p.y);
export const bounds={x:Math.min(...xs)-42,y:Math.min(...ys)-42,w:Math.max(...xs)-Math.min(...xs)+84,h:Math.max(...ys)-Math.min(...ys)+84};
export type Camera = {x:number;y:number;zoom:number};
export const fitCamera: Camera = {x:bounds.x,y:bounds.y,zoom:1};
export function zoomAt(c:Camera,factor:number,ax=.5,ay=.5):Camera {
  const z=Math.max(.65,Math.min(3,c.zoom*factor));
  return {zoom:z,x:c.x+bounds.w*ax*(1/c.zoom-1/z),y:c.y+bounds.h*ay*(1/c.zoom-1/z)};
}
export function clampCamera(c:Camera):Camera {
  // Keep part of the map visible even when the player drags too far.
  const w=bounds.w/c.zoom,h=bounds.h/c.zoom;
  return {...c,x:Math.max(bounds.x-w*.75,Math.min(bounds.x+bounds.w-w*.25,c.x)),
    y:Math.max(bounds.y-h*.75,Math.min(bounds.y+bounds.h-h*.25,c.y))};
}
export type BattleView=ReturnType<typeof view>;
export function visibleUnit(s:BattleView,k:number){return s.units.find(u=>u.pos===k&&!u.under)}
export function moveHint(s:BattleView,k:number){
  const u=s.units.find(u=>u.id===s.actor),t=map.tiles[k];
  if(!u||!t||s.turn!==s.side||s.winner||u.under||u.moves<1||!t.ap||u.ap<t.ap||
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
  if(!u||!t||u.under||u.side===t.side||s.turn!==s.side||s.winner||u.hit||
    u.ap<2||u.protection||t.protection||u.skip===s.round||map.tiles[u.pos]?.spawn||
    map.tiles[t.pos].spawn||u.taunt&&t.id!==0||distance(u.pos,k)>roster[u.id].rng)return false;
  return !ray(u.pos,k).some(z=>map.tiles[z].terrain==="山地"||visibleUnit(s,z)?.side===t.side);
}
export function damageHint(s:BattleView,k:number){
  if(!attackHint(s,k))return null;
  const u=s.units.find(u=>u.id===s.actor)!,t=visibleUnit(s,k)!;
  const a=roster[u.id],b=roster[t.id],magic=[1,3,7].includes(u.id);
  const terrain=map.tiles[k].terrain;
  const raw=damage(magic?a.matk:a.atk*(u.rage?1.2:1),u.hp,a.hp,
    (magic?b.mdef:b.def)+3*Number(t.guard),0,0,terrain==="山地"?5:terrain==="森林"?3:0);
  return {min:Math.max(1,Math.floor(raw*.95)),max:Math.max(1,Math.floor(raw*1.05))};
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
  const u=s.units.find(u=>u.id===s.actor),cell=map.tiles[k];
  if(!u||!cell||s.turn!==s.side||s.winner||u.under||u.id===8||u.cd||
      u.ap<[2,2,2,2,3,2,3,2][u.id])return false;
  const t=visibleUnit(s,k),dist=distance(u.pos,k),r=u.id;
  const open=!!cell.ap&&!cell.spawn&&!t&&!s.holes.some(h=>h.pos===k);
  const enemy=!!t&&t.side!==u.side&&t.id!==8&&!t.protection&&!cell.spawn;
  if(r===0)return enemy&&dist<=3;
  if(r===1||r===6)return enemy&&!u.hit&&!u.protection&&!map.tiles[u.pos].spawn&&(!u.taunt||t!.id===0)&&dist<=(r===1?3:1)&&
      !ray(u.pos,k).some(z=>map.tiles[z].terrain==="山地"||visibleUnit(s,z)?.side===t!.side);
  if(r===2)return dist<=(map.tiles[u.pos].terrain==="森林"?4:3);
  if(r===3)return !!t&&t.id!==u.id&&t.id!==8&&!t.protection&&!cell.spawn&&dist<=3;
  if(r===4)return open&&dist===1&&s.holes.length<2;
  if(r===5)return k===u.pos&&!u.rage;
  return !!t&&t.side===u.side&&t.id!==8&&dist<=3&&!ray(u.pos,k).some(z=>map.tiles[z].terrain==="山地");
}
