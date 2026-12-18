import { map, rules } from "./catalog.js";
import { damage, heroes } from "./rules.js";
import {appendEvent, type Journal, type EventData, type StrikeKind} from "./battleEvents.js";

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
const effects = () => ({
  cd: 0,
  taunt: false,
  hot: 0,
  slow: 0,
  mark: 0,
  rage: 0,
  extended: false,
  under: 0,
  entered: false,
  exited: false,
});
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
      ...effects(),
    };
  });
  const s = {
    units,
    round: 1,
    score: [0, 0],
    order: [] as number[],
    winner: 0,
    version: 0,
    holes: [] as { pos: number; hp: number; done: boolean }[],
    scan: { pos: -1, until: 0 },
    history: [[],[]] as Journal,
  };
  startRound(s);
  return s;
}
type State = ReturnType<typeof fresh>;
type Unit = State["units"][number];
export function upgrade(s: State) {
  s.holes ??= [];
  s.history ??= [[],[]];
  s.scan ??= { pos: -1, until: 0 };
  for (const u of s.units) if (u.cd === undefined) Object.assign(u, effects());
  return s;
}
const deployed = (s: State) => s.units.filter((u) => u.pos >= 0 && u.hp > 0);
const alive = (s: State) => deployed(s).filter((u) => !u.under);
const speed = (u: Unit) => roster[u.id].spd * (u.slow ? 0.85 : 1);
const at = (s: State, k: number) => alive(s).find((u) => u.pos === k);
const label = (u: Unit) => roster[u.id].name;
const melee = (u: Unit) => roster[u.id].rng === 1;
function report(s:State,side:number,e:EventData){
  appendEvent(s.history,side,s.version+1,s.round,e);
}
function seenBy(s:State,u:Unit,side:number){
  return u.pos>=0&&u.hp>0&&(u.under?u.side===side:visible(s,side,u));
}
function seenSides(s:State,u:Unit){return [1,2].map(side=>seenBy(s,u,side))}
function moveReport(s:State,u:Unit,from:number,was:boolean[]){
  if(from===u.pos)return;
  for(const side of [1,2]){
    const before=was[side-1],after=seenBy(s,u,side);
    if(before&&after)report(s,side,{kind:"move",actor:u.id,from,to:u.pos});
    else if(after)report(s,side,{kind:"appear",actor:u.id,to:u.pos});
    else if(before)report(s,side,{kind:"vanish",actor:u.id,from});
  }
}
function enter(s: State, u: Unit, k: number) {
  const from=u.pos,was=seenSides(s,u);
  u.pos = k;
  u.protection = true;
  u.guard = u.exposed = false;
  u.ap = 0;
  u.ready = s.round;
  moveReport(s,u,from,was);
}
function wolf(s: State) {
  const w = s.units[8],
    b = s.units[1];
  const from=w.pos,was=seenSides(s,w);
  if (b.pos < 0) {
    w.pos = -1;
    moveReport(s,w,from,was);
    return;
  }
  if (w.pos >= 0 && distance(w.pos, b.pos) <= 4) return;
  if (w.ready > s.round) return;
  const k = cells
    .map((_, i) => i)
    .filter((i) => distance(i, b.pos) <= 2 && cells[i].ap && empty(s, i))
    .sort((a, c) => distance(a, b.pos) - distance(c, b.pos))[0];
  if (k === undefined) {
    w.pos = -1;
    moveReport(s,w,from,was);
    return;
  }
  if (w.pos < 0) {
    w.hp = 55;
    w.skip = s.round;
    w.protection = false;
  }
  w.pos = k;
  moveReport(s,w,from,was);
}
function startRound(s: State) {
  for (const u of s.units)
    if (u.hp <= 0 && u.ready <= s.round) {
      u.hp = roster[u.id].hp;
      report(s,u.side,{kind:"revive",actor:u.id,amount:u.hp});
    }
  for (const side of [1, 2]) {
    const positions = spawn(side).filter((k) => !at(s, k));
    let slots =
      3 - deployed(s).filter((u) => u.side === side && u.id !== 8).length;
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
  s.order = deployed(s)
    .filter((u) => u.ready <= s.round)
    .sort((a, b) => speed(b) - speed(a) || tie[a.id] - tie[b.id])
    .map((u) => u.id);
  if (s.order.length) begin(s);
}
function begin(s: State) {
  const u = s.units[s.order[0]];
  u.ap = u.id === 8 ? 4 : 8;
  u.cd = Math.max(0, u.cd - 1);
  u.exited = u.entered = false;
  if (u.hot) {
    recover(s, u, 5);
    u.hot--;
  }
  if (u.id === 4) for (const h of s.holes) h.done = true;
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
      s.score[i]++;
      for(const side of [1,2])report(s,side,{kind:"score",side:i+1,amount:s.score[i]});
      if (s.score[i] >= map.win) {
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
  t.mark > 0 ||
  (side === s.units[2].side &&
    s.scan.until > s.round &&
    distance(s.scan.pos, t.pos) <= 1) ||
  alive(s).some(
    (u) =>
      u.side === side &&
      distance(u.pos, t.pos) <= roster[u.id].vis + Number(mountain(u.pos)) &&
      (!forest(t.pos) || distance(u.pos, t.pos) <= 1),
  );
function canHit(s: State, u: Unit, t: Unit, range = roster[u.id].rng) {
  return (
    u.side !== t.side &&
    !u.protection &&
    !t.protection &&
    !cells[t.pos].spawn &&
    visible(s, u.side, t) &&
    distance(u.pos, t.pos) <= range &&
    !ray(u.pos, t.pos).some((k) => mountain(k) || at(s, k)?.side === t.side)
  );
}
function strike(s: State, u: Unit, t: Unit, mult: number, kind:StrikeKind="attack") {
  const from=u.pos,to=t.pos,oldHp=t.hp,actorSeen=seenSides(s,u),targetSeen=seenSides(s,t);
  const a = roster[u.id],
    b = roster[t.id],
    magic = [1, 3, 7].includes(u.id);
  const env = mountain(t.pos) ? 5 : forest(t.pos) ? 3 : 0;
  const raw = damage(
    magic ? a.matk : a.atk * (u.rage ? 1.2 : 1),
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
  for(const side of [1,2]){
    const a=actorSeen[side-1],b=targetSeen[side-1];
    if(a||b)report(s,side,{kind:"strike",strike:kind,...(a?{actor:u.id,from}:{}),
      ...(b?{target:t.id,to,amount:oldHp-t.hp,lethal:t.hp===0}:{})});
  }
  if (!t.hp) {
    if (u.rage && !u.extended && t.id !== 8) {
      u.rage++;
      u.extended = true;
    }
    if (t.id === 0) clearTaunt(s);
    Object.assign(t, effects(), { cd: t.cd });
    t.pos = -1;
    t.deaths++;
    t.ready = s.round + 1 + (t.id === 8 ? 2 : Math.min(t.deaths + 1, 5));
    if (t.id === 1) {
      const w=s.units[8],from=w.pos,was=seenSides(s,w);
      w.pos=-1;moveReport(s,w,from,was);
    }
  }
}
export const costs = [2, 2, 2, 2, 3, 2, 3, 2];
export const cds = [3, 3, 3, 3, 4, 3, 3, 3];
export const help = [
  "3格内选择最多3位敌方英雄，限制下一次行动的攻击目标与移动方向。",
  "点选3格内敌方英雄。100%法攻，速度降低15%，持续2次行动。占攻击额度。",
  "点选3格内地块，森林内4格。揭示中心及周围六格，持续2轮。",
  "引力将3格内的英雄拉近最多2格。斥力推开相邻敌人最多2格，共用冷却。",
  "点相邻空格造洞，下次行动完工。最多两座，进出各1 AP，出洞选洞旁空格。",
  "本次和下一次行动攻击力提高20%，受疗降低20%。击败英雄可延长一次。",
  "点选相邻敌方英雄。120%物攻，自身与相邻最低血量比例友军各恢复6。占攻击额度。",
  "点选3格内友方英雄或自己。后续两次行动开始各恢复5点生命。",
];
function recover(s:State,t: Unit, amount: number) {
  const old=t.hp;
  t.hp = Math.min(
    roster[t.id].hp,
    t.hp + Math.floor(amount * (t.rage ? 0.8 : 1)),
  );
  if(t.hp>old)for(const side of [1,2])if(seenBy(s,t,side))
    report(s,side,{kind:"heal",target:t.id,to:t.pos,amount:t.hp-old});
}
function empty(s: State, k: number) {
  return (
    !!cells[k]?.ap &&
    !cells[k].spawn &&
    !at(s, k) &&
    !s.holes.some((h) => h.pos === k)
  );
}
function eject(s: State, origin: number) {
  const a = s.units[4];
  const dest = cells
    .map((_, k) => k)
    .filter((k) => empty(s, k))
    .sort(
      (x, y) =>
        distance(origin, x) - distance(origin, y) ||
        cells[x].r - cells[y].r ||
        cells[x].q - cells[y].q,
    )[0];
  if (dest !== undefined) {
    const from=a.pos,was=seenSides(s,a);
    a.pos = dest;
    a.under = 0;
    a.exited = true;
    moveReport(s,a,from,was);
  }
}
function clearTaunt(s: State) {
  for (const x of s.units) x.taunt = false;
}
function respond(s: State, u: Unit, t: Unit) {
  if (t.hp && !t.counter && [0, 4, 5].includes(t.id) && canHit(s, t, u)) {
    t.counter = true;
    strike(s, t, u, rules.counter.percent / 100,"counter");
  }
}
function displace(s: State, u: Unit, t: Unit, push: boolean) {
  if (t.protection || cells[t.pos].spawn) return;
  const from=t.pos,was=seenSides(s,t);
  for (let i = 0; i < 2; i++) {
    const n = distance(u.pos, t.pos);
    if (!push && n === 1) break;
    const next = adjacent[t.pos]
      .filter((z) => distance(u.pos, z) === n + (push ? 1 : -1))
      .sort((a, b) => {
        const diff = (z: number) =>
          Math.abs(
            (cells[t.pos].q - cells[u.pos].q) * (cells[z].r - cells[u.pos].r) -
              (cells[t.pos].r - cells[u.pos].r) * (cells[z].q - cells[u.pos].q),
          );
        return diff(a) - diff(b) || (u.side === 1 ? a - b : b - a);
      })[0];
    if (next === undefined || !empty(s, next)) break;
    t.pos = next;
  }
  moveReport(s,t,from,was);
}
function cast(s: State, u: Unit, k: number, push: boolean) {
  const id = u.id,
    cost = costs[id],
    enemy = alive(s).filter(
      (t) =>
        t.side !== u.side &&
        !t.protection &&
        !cells[t.pos].spawn &&
        visible(s, u.side, t),
    );
  const fail = () => {
    throw Error("无效技能目标");
  };
  if (id === 8 || u.cd > 0 || u.ap < cost || (push && id !== 3)) return fail();
  const t = at(s, k),
    range = cells[k] ? distance(u.pos, k) : Infinity;
  // Invalid actions discard their cloned state and journal. The opponent sees
  // only a visible caster; aim coordinates for non-damage abilities stay private.
  for(const side of [1,2])if(seenBy(s,u,side)){
    const own=side===u.side,aim=own&&id!==0&&id!==5&&!push&&cells[k]?k:u.pos;
    report(s,side,{kind:"skill",actor:id,from:u.pos,to:aim,push});
  }
  if (id === 0) {
    if (!Number.isInteger(k) || k < 1 || k > 255) return fail();
    const chosen = s.units.filter((x) => k & (1 << x.id));
    if (
      chosen.length > 3 ||
      chosen.some((x) => !enemy.includes(x) || distance(u.pos, x.pos) > 3)
    )
      return fail();
    for (const x of chosen) x.taunt = true;
  } else if (id === 1 || id === 6) {
    if (
      !t ||
      t.id === 8 ||
      u.hit ||
      cells[u.pos].spawn ||
      !canHit(s, u, t, id === 1 ? 3 : 1) ||
      (u.taunt && t.id !== 0)
    )
      return fail();
    u.hit = true;
    u.exposed = forest(u.pos);
    strike(s, u, t, id === 6 ? 1.2 : 1,"skill");
    if (id === 1) {
      if (t.hp) t.slow = 2;
    } else {
      recover(s,u, 6);
      const ally = alive(s)
        .filter(
          (x) =>
            x !== u &&
            x.side === u.side &&
            x.id !== 8 &&
            distance(x.pos, u.pos) === 1,
        )
        .sort(
          (a, b) =>
            a.hp / roster[a.id].hp - b.hp / roster[b.id].hp || a.id - b.id,
        )[0];
      if (ally) recover(s,ally, 6);
    }
    respond(s, u, t);
  } else if (id === 2) {
    if (range > (forest(u.pos) ? 4 : 3)) return fail();
    s.scan = { pos: k, until: s.round + 2 };
    for (const x of alive(s))
      if (x.side !== u.side && x.id !== 8 && distance(k, x.pos) <= 1)
        x.mark = 2;
  } else if (id === 3) {
    if (push) {
      const victims = alive(s).filter(
        (x) =>
          x.side !== u.side &&
          distance(u.pos, x.pos) === 1 &&
          !cells[x.pos].spawn &&
          !x.protection,
      );
      if (!victims.length) return fail();
      for (const x of victims) displace(s, u, x, true);
    } else {
      if (
        !t ||
        t === u ||
        t.id === 8 ||
        t.protection ||
        cells[t.pos].spawn ||
        range > 3 ||
        !visible(s, u.side, t)
      )
        return fail();
      displace(s, u, t, false);
    }
    wolf(s);
  } else if (id === 4) {
    if (range !== 1 || !empty(s, k) || s.holes.length >= 2) return fail();
    s.holes.push({ pos: k, hp: 20, done: false });
  } else if (id === 5) {
    if (u.rage) return fail();
    u.rage = 2;
    u.extended = false;
  } else if (id === 7) {
    if (
      !t ||
      t.side !== u.side ||
      t.id === 8 ||
      range > 3 ||
      ray(u.pos, k).some(mountain)
    )
      return fail();
    t.hot = 2;
  }
  u.ap -= cost;
  u.cd = cds[id];
}
function burrow(s: State, u: Unit, k: number, action: string) {
  const from=u.pos,was=seenSides(s,u);
  const h = s.holes.find((x) => x.pos === k);
  if (u.id !== 4 || u.ap < 1 || u.taunt) throw Error("不可使用洞口");
  if (
    action === "exitHole" &&
    u.under &&
    !u.exited &&
    empty(s, k) &&
    s.holes.some((x) => x.done && distance(x.pos, k) === 1)
  ) {
    u.pos = k;
    u.under = 0;
    u.exited = true;
  } else if (!u.under && h && distance(h.pos, u.pos) === 1) {
    if (action === "removeHole") s.holes = s.holes.filter((x) => x !== h);
    else if (action === "enterHole" && h.done && !u.entered) {
      u.under = 2;
      u.entered = true;
      u.pos = k;
    } else throw Error("洞口未完工");
  } else throw Error("洞口不可用");
  u.ap--;
  moveReport(s,u,from,was);
}

export function view(s: State, side: number) {
  upgrade(s);
  const units = deployed(s).filter((u) =>
    u.under ? u.side === side : visible(s, side, u),
  );
  const sight = cells.flatMap((_, k) =>
    alive(s).some(
      (u) =>
        u.side === side &&
        distance(u.pos, k) <= roster[u.id].vis + Number(mountain(u.pos)) &&
        (!forest(k) || distance(u.pos, k) <= 1),
    )
      ? [k]
      : [],
  );
  const scan =
    side === s.units[2].side && s.scan.until > s.round
      ? [s.scan.pos, ...adjacent[s.scan.pos]]
      : [];
  const holes = s.holes.filter(
    (h) =>
      side === s.units[4].side || sight.includes(h.pos) || scan.includes(h.pos),
  );
  const actor = s.units[s.order[0]];
  const bench = s.units.filter(
    (u) => u.side === side && u.pos < 0 && u.id !== 8,
  );
  return {
    units,
    holes,
    scan,
    side,
    bench,
    round: s.round,
    score: s.score,
    version: s.version,
    winner: s.winner,
    actor: actor && units.includes(actor) ? actor.id : null,
    turn: actor?.side,
    initiative:s.order.filter(id=>units.includes(s.units[id])),
    events:s.history[side-1].filter(e=>e.revision<=s.version).slice(-64),
  };
}
export function play(original: State, side: number, action: string, k: number) {
  const s = upgrade(structuredClone(original)),
    u = s.units[s.order[0]];
  if (s.winner || !u || u.side !== side) throw Error("尚未轮到你");
  const cell = Number.isInteger(k) ? cells[k] : null;
  if (u.under && action !== "exitHole" && action !== "end")
    throw Error("请先出洞");
  if (
    u.taunt &&
    action === "move" &&
    cell &&
    distance(k, s.units[0].pos) >= distance(u.pos, s.units[0].pos)
  )
    throw Error("嘲讽中");
  if (action === "skill" || action === "push") cast(s, u, k, action === "push");
  else if (["enterHole", "exitHole", "removeHole"].includes(action))
    burrow(s, u, k, action);
  else if (
    action === "move" &&
    cell &&
    cell.ap &&
    u.moves > 0 &&
    u.ap >= cell.ap &&
    distance(u.pos, k) === 1 &&
    !at(s, k) &&
    !s.holes.some((h) => h.pos === k) &&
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
      if (u.hp) strike(s, e, u, rules.opportunity.percent / 100,"opportunity");
    if (u.hp) {
      const from=u.pos,was=seenSides(s,u);
      u.ap -= cell.ap;
      u.moves--;
      u.pos = k;
      moveReport(s,u,from,was);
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
    const hole = s.holes.find((h) => h.pos === k);
    if (u.taunt && t?.id !== 0) throw Error("嘲讽中");
    if (hole) {
      if (
        u.protection ||
        u.side === s.units[4].side ||
        distance(u.pos, k) > roster[u.id].rng ||
        !view(s, side).holes.includes(hole) ||
        ray(u.pos, k).some(
          (z) => mountain(z) || at(s, z)?.side === s.units[4].side,
        )
      )
        throw Error("不能攻击洞口");
      const a = roster[u.id],oldHp=hole.hp;
      hole.hp -= damage(
        [1, 3, 7].includes(u.id) ? a.matk : a.atk * (u.rage ? 1.2 : 1),
        u.hp,
        a.hp,
        5,
      );
      for(const side of [1,2]){
        const a=seenBy(s,u,side),b=view(s,side).holes.includes(hole);
        if(a||b)report(s,side,{kind:"strike",strike:"attack",...(a?{actor:u.id,from:u.pos}:{}),
          ...(b?{to:k,amount:oldHp-Math.max(0,hole.hp),lethal:hole.hp<=0}:{})});
      }
      if (hole.hp <= 0) {
        s.holes = s.holes.filter((h) => h !== hole);
        if (s.units[4].under && !s.holes.some((h) => h.done)) eject(s, k);
      }
    } else {
      if (!t || !canHit(s, u, t)) throw Error("目标不可攻击");
      strike(s, u, t, 1);
      respond(s, u, t);
    }
    u.ap -= 2;
    u.hit = true;
    u.exposed = u.pos >= 0 && forest(u.pos);
  } else if (action === "guard" && u.id !== 8 && !u.guard && u.ap >= 2) {
    u.ap -= 2;
    u.guard = true;
    for(const side of [1,2])if(seenBy(s,u,side))report(s,side,{kind:"guard",actor:u.id,to:u.pos});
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
    if (u.taunt) throw Error("嘲讽中");
    if (u.id === 0) clearTaunt(s);
    const from=u.pos,was=seenSides(s,u);
    enter(s, v, u.pos);
    v.ready = s.round + 1;
    u.pos = -1;
    moveReport(s,u,from,was);
    u.ready = s.round + 1;
    u.ap -= 3;
    wolf(s);
  } else if (action === "end") {
    u.ap = 0;
  } else throw Error("无效行动");
  if (!u.ap || u.pos < 0) {
    if (u.under === 1) eject(s, u.pos);
    else if (u.under === 2) u.under = 1;
    u.taunt = false;
    for (const key of ["slow", "rage", "mark"] as const) if (u[key]) u[key]--;
    u.protection = false;
    u.ap = 0;
    advance(s);
  }
  s.version++;
  return s;
}

