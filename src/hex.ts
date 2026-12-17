import { map, rules } from "./catalog.js";
import { damage, heroes } from "./rules.js";

const cells = map.tiles;
export function distance(a: number, b: number) {
  const x = cells[a].q - cells[b].q,
    y = cells[a].r - cells[b].r;
  return Math.max(Math.abs(x), Math.abs(y), Math.abs(x + y));
}
const adjacent = cells.map((_, i) =>
  cells.map((_, k) => k).filter((k) => distance(i, k) === 1),
);
const mountain = (k: number) => cells[k].terrain === "山地";
const forest = (k: number) => cells[k].terrain === "森林";
const home = (side: number) => (side === 1 ? "blue" : "red");
const spawn = (side: number) =>
  cells
    .map((_, i) => i)
    .filter((k) => cells[k].spawn === home(side))
    .sort(
      (a, b) =>
        Math.abs(cells[a].r) -
        Math.abs(cells[b].r) +
        ((side === 1 ? 1 : -1) * (cells[b].r - cells[a].r)) / 10,
    );
export const roster = [
  ...heroes,
  { ...heroes[1].companion!, name: "骸骨狼", id: "wolf" },
];
export function ray(a: number, b: number) {
  const n = distance(a, b),
    out = new Set<number>();
  for (let i = 1; i < n; i++) {
    const scores = cells.map((t) => {
      const q = t.q * n - cells[a].q * (n - i) - cells[b].q * i,
        r = t.r * n - cells[a].r * (n - i) - cells[b].r * i;
      return q * q + q * r + r * r;
    });
    const min = Math.min(...scores);
    scores.forEach((v, k) => {
      if (v === min) out.add(k);
    });
  }
  return [...out];
}
export function fresh() {
  const units = roster.map((h, id) => {
    const side = [0, 2, 4, 7].includes(id) ? 1 : 2;
    const slot = (side === 1 ? [2, 0, 7] : [5, 3, 6]).indexOf(id);
    return {
      id,
      side,
      pos: slot < 0 ? -1 : spawn(side)[slot],
      hp: h.hp,
      ap: 0,
      moves: 0,
      hit: false,
      guard: false,
      op: 0,
      counter: false,
      exposed: false,
      protection: false,
      ready: 1,
      deaths: 0,
      skip: 0,
    };
  });
  const s = {
    units,
    round: 1,
    score: [0, 0],
    order: [] as number[],
    winner: 0,
    version: 0,
  };
  startRound(s);
  return s;
}
type State = ReturnType<typeof fresh>;
type Unit = State["units"][number];
const alive = (s: State) => s.units.filter((u) => u.pos >= 0 && u.hp > 0);
const at = (s: State, k: number) => alive(s).find((u) => u.pos === k);
const label = (u: Unit) => roster[u.id].name;
const melee = (u: Unit) => roster[u.id].rng === 1;
function enter(s: State, u: Unit, k: number) {
  u.pos = k;
  u.protection = true;
  u.guard = u.exposed = false;
  u.ap = 0;
  u.ready = s.round;
}
function wolf(s: State) {
  const w = s.units[8],
    b = s.units[1];
  if (b.pos < 0) {
    w.pos = -1;
    return;
  }
  if (w.pos >= 0 && distance(w.pos, b.pos) <= 4) return;
  if (w.ready > s.round) return;
  const k = cells
    .map((_, i) => i)
    .filter(
      (i) =>
        distance(i, b.pos) <= 2 && cells[i].ap && !cells[i].spawn && !at(s, i),
    )
    .sort((a, c) => distance(a, b.pos) - distance(c, b.pos))[0];
  if (k === undefined) {
    w.pos = -1;
    return;
  }
  if (w.pos < 0) {
    w.hp = 55;
    w.skip = s.round;
    w.protection = false;
  }
  w.pos = k;
}
function startRound(s: State) {
  for (const u of s.units)
    if (u.hp <= 0 && u.ready <= s.round) u.hp = roster[u.id].hp;
  for (const side of [1, 2]) {
    const positions = spawn(side).filter((k) => !at(s, k));
    let slots =
      3 - alive(s).filter((u) => u.side === side && u.id !== 8).length;
    for (const u of s.units
      .filter(
        (u) =>
          u.side === side &&
          u.pos < 0 &&
          u.id !== 8 &&
          u.hp > 0 &&
          u.ready <= s.round,
      )
      .sort((a, b) => a.ready - b.ready)) {
      if (!positions.length || slots <= 0) break;
      enter(s, u, positions.shift()!);
      slots--;
    }
  }
  wolf(s);
  const tie = s.units.map(() => Math.random());
  s.order = alive(s)
    .filter((u) => u.ready <= s.round)
    .sort(
      (a, b) => roster[b.id].spd - roster[a.id].spd || tie[a.id] - tie[b.id],
    )
    .map((u) => u.id);
  if (s.order.length) begin(s);
}
function begin(s: State) {
  const u = s.units[s.order[0]];
  u.ap = u.id === 8 ? 4 : 8;
  u.moves = roster[u.id].mov;
  u.guard = u.hit = u.counter = u.exposed = false;
}
function advance(s: State) {
  s.order.shift();
  while (s.order.length && s.units[s.order[0]].pos < 0) s.order.shift();
  if (s.order.length) {
    begin(s);
    return;
  }
  do {
    const counts = [1, 2].map(
      (side) =>
        alive(s).filter(
          (u) =>
            u.side === side && u.id !== 8 && !u.protection && cells[u.pos].zone,
        ).length,
    );
    if (counts[0] !== counts[1]) {
      const i = counts[0] > counts[1] ? 0 : 1;
      if (++s.score[i] >= map.win) {
        s.winner = i + 1;
        return;
      }
    }
    s.round++;
    startRound(s);
  } while (!s.order.length);
}
const visible = (s: State, side: number, t: Unit) =>
  side === t.side ||
  t.exposed ||
  alive(s).some(
    (u) =>
      u.side === side &&
      distance(u.pos, t.pos) <= roster[u.id].vis + Number(mountain(u.pos)) &&
      (!forest(t.pos) || distance(u.pos, t.pos) <= 1),
  );
function canHit(s: State, u: Unit, t: Unit) {
  return (
    u.side !== t.side &&
    !u.protection &&
    !t.protection &&
    !cells[t.pos].spawn &&
    visible(s, u.side, t) &&
    distance(u.pos, t.pos) <= roster[u.id].rng &&
    !ray(u.pos, t.pos).some((k) => mountain(k) || at(s, k)?.side === t.side)
  );
}
function strike(s: State, u: Unit, t: Unit, mult: number) {
  const a = roster[u.id],
    b = roster[t.id],
    magic = [1, 3, 7].includes(u.id);
  const env = mountain(t.pos) ? 5 : forest(t.pos) ? 3 : 0;
  const raw = damage(
    magic ? a.matk : a.atk,
    u.hp,
    a.hp,
    (magic ? b.mdef : b.def) + 3 * Number(t.guard),
    0,
    0,
    env,
    mult,
  );
  t.hp = Math.max(
    0,
    t.hp - Math.max(1, Math.floor(raw * (0.95 + 0.1 * Math.random()))),
  );
  if (!t.hp) {
    t.pos = -1;
    t.deaths++;
    t.ready = s.round + 1 + (t.id === 8 ? 2 : Math.min(t.deaths + 1, 5));
    if (t.id === 1) s.units[8].pos = -1;
  }
}
export function view(s: State, side: number) {
  const units = alive(s).filter((u) => visible(s, side, u));
  const actor = s.units[s.order[0]];
  const bench = s.units.filter(
    (u) => u.side === side && u.pos < 0 && u.id !== 8,
  );
  return {
    units,
    side,
    bench,
    round: s.round,
    score: s.score,
    version: s.version,
    winner: s.winner,
    actor: actor && units.includes(actor) ? actor.id : null,
    turn: actor?.side,
  };
}
export function play(original: State, side: number, action: string, k: number) {
  const s = structuredClone(original),
    u = s.units[s.order[0]];
  if (s.winner || !u || u.side !== side) throw Error("尚未轮到你");
  const cell = Number.isInteger(k) ? cells[k] : null;
  if (
    action === "move" &&
    cell &&
    cell.ap &&
    u.moves > 0 &&
    u.ap >= cell.ap &&
    distance(u.pos, k) === 1 &&
    !at(s, k) &&
    (!cell.spawn || cell.spawn === home(side))
  ) {
    const foes = alive(s).filter(
      (e) =>
        melee(e) &&
        e.op !== s.round &&
        distance(e.pos, k) > 1 &&
        canHit(s, e, u),
    );
    for (const e of foes) e.op = s.round;
    for (const e of foes)
      if (u.hp) strike(s, e, u, rules.opportunity.percent / 100);
    if (u.hp) {
      u.ap -= cell.ap;
      u.moves--;
      u.pos = k;
      wolf(s);
    }
  } else if (
    action === "attack" &&
    cell &&
    !u.hit &&
    !cells[u.pos].spawn &&
    u.ap >= 2 &&
    u.skip !== s.round
  ) {
    const t = at(s, k);
    if (!t || !canHit(s, u, t)) throw Error("目标不可攻击");
    u.ap -= 2;
    u.hit = true;
    u.exposed = forest(u.pos);
    strike(s, u, t, 1);
    if (t.hp && !t.counter && [0, 4, 5].includes(t.id) && canHit(s, t, u)) {
      t.counter = true;
      strike(s, t, u, rules.counter.percent / 100);
    }
  } else if (action === "guard" && u.id !== 8 && !u.guard && u.ap >= 2) {
    u.ap -= 2;
    u.guard = true;
  } else if (
    action === "swap" &&
    cells[u.pos].spawn &&
    u.ap >= 3 &&
    Number.isInteger(k)
  ) {
    const v = s.units[k];
    if (
      !v ||
      v.side !== side ||
      v.pos >= 0 ||
      !v.hp ||
      v.ready > s.round ||
      k === 8
    )
      throw Error("无法换入");
    enter(s, v, u.pos);
    v.ready = s.round + 1;
    u.pos = -1;
    u.ready = s.round + 1;
    u.ap -= 3;
    wolf(s);
  } else if (action === "end") {
    u.ap = 0;
  } else throw Error("无效行动");
  if (!u.ap || u.pos < 0) {
    u.protection = false;
    u.ap = 0;
    advance(s);
  }
  s.version++;
  return s;
}
