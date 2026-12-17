import { distance, fresh, play, view } from "./hex.js";
import { map } from "./catalog.js";
type Battle = ReturnType<typeof fresh>;
const tiles = map.tiles;
const neighbours = tiles.map((_, i) =>
  tiles.flatMap((_, k) => (distance(i, k) === 1 ? [k] : [])),
);
export const saveKey = "hct.solo.302.v1";
export function resume(): { battle: Battle; side: number } {
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey) || "null");
    if (
      saved &&
      [1, 2].includes(saved.side) &&
      saved.battle.units.length === 9 &&
      (saved.battle.winner || view(saved.battle, saved.side).turn)
    )
      return saved;
  } catch {}
  return { battle: fresh(), side: 1 };
}
// Plan from the same fog-filtered board as a player. Only the engine resolves actions.
export function botStep(s: Battle) {
  if (s.winner) return s;
  const a = s.units[s.order[0]],
    side = a.side,
    seen = view(s, side).units;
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
  if (a.moves > 0 && !tiles[a.pos].zone) {
    const blocked = new Set(seen.map((u) => u.pos));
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
        const { ap, spawn } = tiles[cell];
        if (
          !ap ||
          done.has(cell) ||
          blocked.has(cell) ||
          spawn === (side === 1 ? "red" : "blue") ||
          (p.first === -1 && ap > a.ap)
        )
          continue;
        queue.push({
          cell,
          cost: p.cost + ap,
          first: p.first === -1 ? cell : p.first,
        });
      }
    }
  }
  if (!a.guard && a.id !== 8 && a.ap >= 2) return play(s, side, "guard", 0);
  return play(s, side, "end", 0);
}
