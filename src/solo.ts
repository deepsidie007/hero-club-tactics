import {tacticalStep} from "./tacticsAI.js";
import { distance, fresh, play, view, roster,unitStats,unitLevel } from "./hex.js";
import { map } from "./catalog.js";
import {mapDef,getFeature,wallAt,extendedTiles} from "./mapFeatures.js";
import {interactHint,attackHint,branchHint,skillHint} from "./battleMapMath.js";
import {activeBranch,attacks,packTargets} from "./growth.js";
type Battle = ReturnType<typeof fresh>;
const tiles = extendedTiles;
const neighbours = tiles.map((_, i) =>
  tiles.flatMap((_, k) => (distance(i, k) === 1 ? [k] : [])),
);
export const saveKey = "hct.solo.314.candidate.v1";
export function resume(): { battle: Battle|null; side: number } {
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey) || "null");
    if(saved&&[1,2].includes(saved.side)&&saved.battle===null)return saved;
    if (
      saved &&
      [1, 2].includes(saved.side) &&
      [9,roster.length].includes(saved.battle?.units?.length) &&
      (saved.battle.winner || view(saved.battle, saved.side).turn)
    )
      return saved;
  } catch {}
  return { battle: null, side: 1 };
}
// Plan from the same fog-filtered board as a player. Only the engine resolves actions.
export function legacyBotStep(s: Battle) {
  if (s.winner) return s;
  const a = s.units[s.order[0]],
    side = a.side,
    sensed = view(s, side),seen=sensed.units,tiles=mapDef(sensed.mapId).tiles;
  const enemies=seen.filter(x=>x.side!==side&&!x.under&&!x.protection&&x.id!==8).sort((x,y)=>x.hp-y.hp);
  const wounded=seen.filter(x=>x.side===side&&x.id!==8&&x.hp<unitStats(x).hp).sort((x,y)=>x.hp/unitStats(x).hp-y.hp/unitStats(y).hp);
  for(const lv of [8,6,4]){
   const n=activeBranch(a,lv);if(!n||a.branchCd[lv]||a.ap<n.ap!)continue;
   let choices:number[]=[];
   if(n.target==="burrow"&&a.under){choices=tiles.flatMap((_,k)=>enemies.map(t=>packTargets(k,t.pos)));}
   else if(n.target==="double")choices=enemies.map(t=>packTargets(t.pos,t.pos));
   else if(n.target==="enemy")choices=enemies.map(t=>t.pos);
   else if(n.target==="area")choices=enemies.map(t=>t.pos);
   else if(n.target==="ball")choices=enemies.flatMap(t=>[0,1,2].map(axis=>packTargets(t.pos,axis)));
   else if(n.target==="ally")choices=wounded.map(t=>t.pos);
   else if(n.target==="line")choices=enemies.flatMap(t=>[0,1,2].map(axis=>packTargets(t.pos,axis)));
   else if(n.target==="structure")choices=sensed.objects.filter(f=>f.owner===a.id&&f.hp).map(f=>f.pos);
   else if(n.target==="pairCells"&&enemies.length){const near=tiles.flatMap((t,k)=>distance(a.pos,k)<=2&&t.ap&&!t.zone&&!t.spawn?[k]:[]);choices=near.flatMap(x=>near.filter(y=>distance(x,y)===1).map(y=>packTargets(x,y)));}

   else if(n.target==="self"){
    const near=enemies.some(t=>distance(a.pos,t.pos)<=(n.range??2));
    if(attacks(n)?near:a.id===2?!!enemies.length&&a.moves<unitStats(a).mov:a.id===3?near:a.id===5&&lv===8?a.hp>unitStats(a).hp*.6&&near:a.id===5||a.id===8?a.hp<unitStats(a).hp*.65:wounded.length>0||near)choices=[a.pos];
   }
   for(const k of choices)if(branchHint(sensed,k,lv))try{return play(s,side,"branch"+lv,k)}catch{/* authoritative engine rejects stale/hidden targets */}
  }
  if (a.under) return play(s, side, "end", 0);
  const f=getFeature(sensed,a.pos);
  const foes=seen.filter(x=>x.side!==side&&!x.protection&&!x.under);
  const closerToFoe=(to:number)=>foes.length>0&&Math.min(...foes.map(x=>distance(to,x.pos)))+1<Math.min(...foes.map(x=>distance(a.pos,x.pos)));
  if(interactHint(sensed,a.pos)&&((f?.kind==="spring"&&a.hp<=unitStats(a).hp-10)||(f?.kind==="portal"&&(distance(f.link!,63)<distance(a.pos,63)||closerToFoe(f.link!))))){
    try{return play(s,side,"interact",a.pos)}catch{/* occupied in fog */}
  }
  const foesInSight = seen
    .filter(
      (x) =>
        x.side !== side && !x.protection && !tiles[x.pos].spawn && x.id !== 8,
    )
    .sort((x, y) => x.hp - y.hp);
  if (!a.cd && a.id !== 8 && unitLevel(a)>=2) {
    const choices: [string, number][] = [];
    if (a.id === 0)
      choices.push([
        "skill",
        foesInSight
          .filter((x) => distance(a.pos, x.pos) <= 3)
          .reduce((mask, x) => mask | (1 << x.id), 0),
      ]);
    if ([1,6,11].includes(a.id))
      for (const x of foesInSight) choices.push(["skill", x.pos]);
    if (a.id === 2 && !foesInSight.length) {
      const target = tiles
        .map((_, i) => i)
        .filter((i) => distance(a.pos, i) <= 3)
        .sort((x, y) => distance(x, 63) - distance(y, 63))[0];
      choices.push(["skill", target]);
    }
    if (a.id === 3 && tiles[a.pos].zone) choices.push(["push", a.pos]);
    if (a.id === 5 && foesInSight.some((x) => distance(x.pos, a.pos) === 1))
      choices.push(["skill", a.pos]);
    if(a.id===9&&foesInSight.length)for(const x of seen.filter(x=>x.side===side&&x.id!==8&&!x.wards.some(w=>w.magicOnly)))choices.push(["skill",x.pos]);
    if(a.id===10&&!tiles[a.pos].zone){for(const k of tiles.flatMap((_,k)=>skillHint(sensed,k)&&distance(k,63)<distance(a.pos,63)?[k]:[]).sort((x,y)=>distance(x,63)-distance(y,63)))choices.push(["skill",k]);}
    if(a.id===12&&foesInSight.length){for(const k of tiles.flatMap((_,k)=>skillHint(sensed,k)&&distance(k,63)>distance(a.pos,63)&&foesInSight.some(f=>distance(f.pos,k)<=2)?[k]:[]))choices.push(["skill",k]);}
    if (a.id === 7)
      for (const x of seen
        .filter(
          (x) =>
            x.side === side && x.id !== 8 && x.hp < unitStats(x).hp && !x.hot,
        )
        .sort((x, y) => x.hp - y.hp))
        choices.push(["skill", x.pos]);
    for (const [action, k] of choices) {
      try {
        return play(s, side, action, k);
      } catch {
        /* try next available action */
      }
    }
  }
  if (!a.hit && !a.protection && a.ap >= 2 && !tiles[a.pos].spawn) {
    const foes = seen
      .filter((x) => x.side !== side)
      .sort(
        (x, y) =>
          Number(tiles[y.pos].zone) - Number(tiles[x.pos].zone) || x.hp - y.hp,
      );
    for (const foe of foes) {
      try {
        return play(s, side, "attack", foe.pos);
      } catch {
        /* obstructed or out of range */
      }
    }
  }
  if (a.moves > 0 && !a.root && !tiles[a.pos].zone) {
    const blocked = new Set([
      ...seen.map((u) => u.pos),
      ...sensed.holes.map((h) => h.pos),
      ...sensed.objects.filter(f=>f.kind==="wall"&&f.hp).map(f=>f.pos),
    ]);
    const queue = [{ cell: a.pos, cost: 0, first: -1 }];
    const done = new Set<number>();
    while (queue.length) {
      queue.sort((x, y) => x.cost - y.cost);
      const p = queue.shift()!;
      if (done.has(p.cell)) continue;
      done.add(p.cell);
      if (tiles[p.cell].zone) {
        try {
          return play(s, side, "move", p.first);
        } catch {
          break;
        }
      }
      for (const cell of neighbours[p.cell]) {
        const destination=tiles[cell];if(!destination)continue;
        const { ap, spawn } = destination;
        if (
          !ap ||
          done.has(cell) ||
          blocked.has(cell) ||
          spawn === (side === 1 ? "red" : "blue") ||
          (p.first === -1 && ap+a.extraMoveAP > a.ap)
        )
          continue;
        queue.push({
          cell,
          cost: p.cost + ap + (getFeature(sensed,cell)?.kind==="trap"?4:0),
          first: p.first === -1 ? cell : p.first,
        });
      }
    }
  }
  const wall=sensed.objects.find(f=>f.kind==="wall"&&f.hp&&attackHint(sensed,f.pos));
  if(wall&&!tiles[a.pos].zone)try{return play(s,side,"attack",wall.pos)}catch{}
  if (!a.guard && a.id !== 8 && a.ap >= 2) return play(s, side, "guard", 0);
  return play(s, side, "end", 0);
}

export function botStep(s:Battle){return tacticalStep(s,"objective");}
