import {applyPoints,defaultBuild,hasNode,activeBranch,type HeroBuild,validBuild} from "./growth.js";
import { map, rules } from "./catalog.js";
import { damage, heroes } from "./rules.js";
import {DEFAULT_MAP,mapDef,extendedTiles,newFeatures,wallAt,getFeature,conceal,terrainDefense,heightMultiplier,type MapId} from "./mapFeatures.js";
import {appendEvent, type Journal, type EventData, type StrikeKind} from "./battleEvents.js";

const cells = extendedTiles;
export function distance(a: number, b: number) {
  const x = cells[a].q - cells[b].q,
    y = cells[a].r - cells[b].r;
  return Math.max(Math.abs(x), Math.abs(y), Math.abs(x + y));
}
const adjacent = cells.map((_, i) =>
  cells.map((_, k) => k).filter((k) => distance(i, k) === 1),
);
const tile = (s:State,k:number) => mapDef(s.mapId).tiles[k];
const mountain = (s:State,k:number) => tile(s,k)?.terrain === "山地";
const forest = (s:State,k:number) => conceal(tile(s,k)?.terrain);
const blockedRay=(s:State,k:number)=>mountain(s,k)||wallAt(s,k);
const home = (side: number) => (side === 1 ? "blue" : "red");
const spawn = (side: number,mapId:MapId=DEFAULT_MAP) =>
  mapDef(mapId).tiles
    .map((_, i) => i)
    .filter((k) => mapDef(mapId).tiles[k].spawn === home(side))
    .sort(
      (a, b) =>
        Math.abs(cells[a].r) -
        Math.abs(cells[b].r) +
        ((side === 1 ? 1 : -1) * (cells[b].r - cells[a].r)) / 10,
    );
export const roster = [
  ...heroes.slice(0,8),
  { ...heroes[1].companion!, name: "骸骨狼", id: "wolf" },
  ...heroes.slice(8),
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
  interacted: false,
});
export type Lineup={starters:number[];bench:number[];builds?:Record<number,HeroBuild>};
export function unitStats(u:{id:number;build?:HeroBuild}){
 return applyPoints(roster[u.id],u.id===8?u.build?.wolf:u.build?.points);
}
export const unitLevel=(u:{build?:HeroBuild})=>u.build?.level??2;
export function attackStat(u:{id:number;build?:HeroBuild;weak?:number;rage?:number},magic:boolean){
 const a=unitStats(u);return Math.max(0,(magic?a.matk:a.atk)-(u.weak?2:0))*(magic?1:u.rage?1.2:1);
}

export function fresh(mapId: MapId=DEFAULT_MAP, lineups?:[Lineup,Lineup]) {
  const units = roster.map((h, id) => {
    const sides=lineups??[{starters:[2,0,7],bench:[4]},{starters:[5,3,6],bench:[1]}];
    const side=id===8?2:sides.findIndex(l=>l.starters.includes(id)||l.bench.includes(id))+1;
    const slot=side?sides[side-1].starters.indexOf(id):-1;
    const owner=id===8?1:id;
    const candidate=side?sides[side-1].builds?.[owner]:undefined;
    const build=validBuild(owner,candidate)?structuredClone(candidate):defaultBuild(owner);
    return {
      id,build,branchCd:{} as Record<number,number>,weak:0,healCut:0,shield:0,shieldTurns:0,bloodHealRound:0,moved:false,tauntWeak:false,tauntVulnerable:false,
      side,
      pos: slot < 0 ? -1 : spawn(side,mapId)[slot],
      hp: applyPoints(h,id===8?build.wolf:build.points).hp,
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
    mapId,
    objects:newFeatures(mapId),
    round: 1,
    score: [0, 0],
    order: [] as number[],
    winner: 0,
    version: 0,
    holes: [] as { pos: number; hp: number; done: boolean }[],
    scan: { pos: -1, until: 0 },
    history: [[],[]] as Journal,
    practiceBuilds: [lineups?.[0].builds??{},lineups?.[1].builds??{}] as [Record<number,HeroBuild>,Record<number,HeroBuild>],
  };
  startRound(s);
  return s;
}
type State = ReturnType<typeof fresh>;
type Unit = State["units"][number];
export function upgrade(s: State) {
  s.mapId ??= "classic";
  s.objects ??= newFeatures(s.mapId);
  s.holes ??= [];
  s.history ??= [[],[]];
  s.scan ??= { pos: -1, until: 0 };
  for (const u of s.units) {if (u.cd === undefined) Object.assign(u, effects());u.interacted ??= false;u.build??=defaultBuild(u.id===8?1:u.id);u.branchCd??={};u.shield??=0;u.shieldTurns??=0;u.bloodHealRound??=0;u.weak??=0;u.healCut??=0;u.moved??=false;u.tauntWeak??=false;u.tauntVulnerable??=false;}
  return s;
}
const deployed = (s: State) => s.units.filter((u) => u.pos >= 0 && u.hp > 0);
const alive = (s: State) => deployed(s).filter((u) => !u.under);
const speed = (u: Unit) => unitStats(u).spd * (u.slow ? 0.85 : 1);
const at = (s: State, k: number) => alive(s).find((u) => u.pos === k);
const label = (u: Unit) => unitStats(u).name;
const melee = (u: Unit) => unitStats(u).rng === 1;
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
  const k = mapDef(s.mapId).tiles
    .map((_, i) => i)
    .filter((i) => distance(i, b.pos) <= 2 && tile(s,i).ap && empty(s, i))
    .sort((a, c) => distance(a, b.pos) - distance(c, b.pos))[0];
  if (k === undefined) {
    w.pos = -1;
    moveReport(s,w,from,was);
    return;
  }
  if (w.pos < 0) {
    w.hp = unitStats(w).hp;
    w.skip = s.round;
    w.protection = false;
  }
  w.pos = k;
  moveReport(s,w,from,was);trapEntry(s,w);
}
function startRound(s: State) {
  for (const u of s.units)
    if (u.hp <= 0 && u.ready <= s.round) {
      u.hp = unitStats(u).hp;
      report(s,u.side,{kind:"revive",actor:u.id,amount:u.hp});
    }
  for (const side of [1, 2]) {
    const positions = spawn(side,s.mapId).filter((k) => !at(s, k));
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
  for(const key of Object.keys(u.branchCd))u.branchCd[Number(key)]=Math.max(0,u.branchCd[Number(key)]-1);
  u.moved=false;u.bloodHealRound=0;
  u.exited = u.entered = u.interacted = false;
  if (u.hot) {
    recover(s, u, 5);
    u.hot--;
  }
  if (u.id === 4) for (const h of s.holes) h.done = true;
  u.moves = unitStats(u).mov;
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
            u.side === side && u.id !== 8 && !u.protection && tile(s,u.pos).zone,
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
      distance(u.pos, t.pos) <= unitStats(u).vis + Number(mountain(s,u.pos)) &&
      (!forest(s,t.pos) || distance(u.pos, t.pos) <= 1),
  );
function canHit(s: State, u: Unit, t: Unit, range = unitStats(u).rng) {
  return (
    u.side !== t.side &&
    !u.protection &&
    !t.protection &&
    !tile(s,t.pos).spawn &&
    visible(s, u.side, t) &&
    distance(u.pos, t.pos) <= range &&
    !ray(u.pos, t.pos).some((k) => blockedRay(s,k) || at(s, k)?.side === t.side)
  );
}
function strike(s: State, u: Unit, t: Unit, mult: number, kind:StrikeKind="attack") {
  const from=u.pos,to=t.pos,oldHp=t.hp,actorSeen=seenSides(s,u),targetSeen=seenSides(s,t);
  const a = unitStats(u),
    b = unitStats(t),
    magic = [1, 3, 7, 11, 12].includes(u.id);
  const env = terrainDefense(tile(s,t.pos).terrain);
  const raw = damage(
    attackStat(u,magic),
    u.hp,
    a.hp,
    (magic ? b.mdef : b.def) + 3 * Number(t.guard),
    0,
    0,
    env,
    mult*(u.tauntWeak?0.7:1)*(t.tauntVulnerable?1.2:1)*(u.id===5&&hasNode(u,0,6)&&t.hp<b.hp/2?1.15:1)*(t.id===5&&hasNode(t,1,6)&&t.hp<b.hp/2?.85:1)*heightMultiplier(s.mapId,tile(s,u.pos).terrain,tile(s,t.pos).terrain),
  );
  const rolled=raw===0?0:Math.max(1,Math.floor(raw*(0.95+0.1*Math.random())));
  const absorbed=Math.min(t.shield,rolled);t.shield-=absorbed;
  t.hp=Math.max(0,t.hp-(rolled-absorbed));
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
    kill(s,t);
    if(u.id===5&&hasNode(u,0,6)&&t.id!==8&&u.bloodHealRound!==s.round){u.bloodHealRound=s.round;recover(s,u,Math.floor(a.hp*.15));}
  }
}
function kill(s:State,t:Unit){
    if (t.id === 0) clearTaunt(s);
    Object.assign(t, effects(), { cd: t.cd,shield:0,shieldTurns:0,weak:0,healCut:0,tauntWeak:false,tauntVulnerable:false });
    t.pos = -1;
    t.deaths++;
    t.ready = s.round + 1 + (t.id === 8 ? 2 : Math.min(t.deaths + 1, 5));
    if (t.id === 1) {
      const w=s.units[8],from=w.pos,was=seenSides(s,w);
      w.pos=-1;moveReport(s,w,from,was);
    }
}
function trapEntry(s:State,u:Unit){
  if(u.pos<0||u.hp<=0||u.under||getFeature(s,u.pos)?.kind!=="trap")return;
  const k=u.pos,old=u.hp,seen=seenSides(s,u);
  u.hp=Math.max(0,u.hp-8);
  for(const side of [1,2])if(seen[side-1])report(s,side,{kind:"trap",target:u.id,to:k,amount:old-u.hp,lethal:!u.hp});
  if(!u.hp)kill(s,u);
}
function interact(s:State,u:Unit,k:number){
  const f=getFeature(s,k);
  if(!f||u.pos!==k||u.interacted||u.ap<2||u.taunt||u.under||u.protection||u.id===8)throw Error("机关不可用");
  if(f.kind==="portal"){
    const to=f.link!;
    if(!empty(s,to))throw Error("传送终点不可用");
    const from=u.pos,was=seenSides(s,u);u.pos=to;
    for(const side of [1,2]){
      const before=was[side-1],after=seenBy(s,u,side);
      if(before||after)report(s,side,{kind:"portal",actor:u.id,...(before?{from}:{}),...(after?{to}: {})});
    }
  }else if(f.kind==="spring"){
    if((f.readyRound??1)>s.round||u.hp>=unitStats(u).hp)throw Error("圣泉不可用");
    f.readyRound=s.round+2;recover(s,u,12);
    for(const side of [1,2])if(seenBy(s,u,side))report(s,side,{kind:"spring",actor:u.id,to:k});
  }else throw Error("机关不可用");
  u.ap-=2;u.interacted=true;
  if(f.kind==="portal")wolf(s);
}
export const costs = [2, 2, 2, 2, 3, 2, 3, 2, 0, 3, 2, 3, 3];
export const cds = [3, 3, 3, 3, 4, 3, 3, 3, 0, 3, 3, 3, 3];
export const help = [
  "3格内选择最多3位敌方英雄，限制下一次行动的攻击目标与移动方向。",
  "点选3格内敌方英雄。100%法攻，速度降低15%，持续2次行动。占攻击额度。",
  "点选3格内地块，森林内4格。揭示中心及周围六格，持续2轮。",
  "引力将3格内的英雄拉近最多2格。斥力推开相邻敌人最多2格，共用冷却。",
  "点相邻空格造洞，下次行动完工。最多两座，进出各1 AP，出洞选洞旁空格。",
  "本次和下一次行动攻击力提高20%，受疗降低20%。击败英雄可延长一次。",
  "点选相邻敌方英雄。120%物攻，自身与相邻最低血量比例友军各恢复6。占攻击额度。",
  "点选3格内友方英雄或自己。后续两次行动开始各恢复5点生命。",
  "", "点选3格内敌方英雄，140%物攻，占攻击额度。",
  "自身进入防御状态并恢复8点生命。","点选3格内敌方英雄，100%法攻并减速2次行动，占攻击额度。",
  "点选3格内友方英雄（含自己），立即恢复12点生命。",
];
function recover(s:State,t: Unit, amount: number) {
  const old=t.hp;
  t.hp = Math.min(
    unitStats(t).hp,
    t.hp + Math.floor(amount * (1-(t.rage?.2:0)+(t.id===5&&hasNode(t,1,6)?.2:0))*(t.healCut?.5:1)),
  );
  if(t.hp>old)for(const side of [1,2])if(seenBy(s,t,side))
    report(s,side,{kind:"heal",target:t.id,to:t.pos,amount:t.hp-old});
}
function empty(s: State, k: number) {
  return (
    !!tile(s,k)?.ap &&
    !wallAt(s,k) &&
    !tile(s,k)?.spawn &&
    !at(s, k) &&
    !s.holes.some((h) => h.pos === k)
  );
}
function eject(s: State, origin: number) {
  const a = s.units[4];
  const dest = mapDef(s.mapId).tiles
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
    trapEntry(s,a);
  }
}
function clearTaunt(s: State) {
  for (const x of s.units) {x.taunt=false;x.tauntWeak=false;x.tauntVulnerable=false;}
}
function respond(s: State, u: Unit, t: Unit) {
  if (t.hp && !t.counter && [0, 4, 5, 10].includes(t.id) && canHit(s, t, u)) {
    t.counter = true;
    strike(s, t, u, rules.counter.percent / 100,"counter");
  }
}
function displace(s: State, u: Unit, t: Unit, push: boolean,steps=2) {
  if (t.protection || tile(s,t.pos).spawn) return;
  const from=t.pos,was=seenSides(s,t);
  for (let i = 0; i < steps; i++) {
    const n = distance(u.pos, t.pos);
    if (!push && n === 1) break;
    const next = adjacent[t.pos]
      .filter((z) => !!tile(s,z) && distance(u.pos, z) === n + (push ? 1 : -1))
      .sort((a, b) => {
        const diff = (z: number) =>
          Math.abs(
            (cells[t.pos].q - cells[u.pos].q) * (cells[z].r - cells[u.pos].r) -
              (cells[t.pos].r - cells[u.pos].r) * (cells[z].q - cells[u.pos].q),
          );
        return diff(a) - diff(b) || (u.side === 1 ? a - b : b - a);
      })[0];
    if (next === undefined || !empty(s, next)) break;
    const prev=t.pos,before=seenSides(s,t);t.pos = next;
    moveReport(s,t,prev,before);trapEntry(s,t);if(!t.hp)break;
  }
}
function cast(s: State, u: Unit, k: number, push: boolean) {
  const id = u.id,
    cost = costs[id],
    enemy = alive(s).filter(
      (t) =>
        t.side !== u.side &&
        !t.protection &&
        !tile(s,t.pos).spawn &&
        visible(s, u.side, t),
    );
  const fail = () => {
    throw Error("无效技能目标");
  };
  if (id === 8 || unitLevel(u)<2 || u.cd > 0 || u.ap < cost || (push && id !== 3)) return fail();
  const t = at(s, k),
    range = tile(s,k) ? distance(u.pos, k) : Infinity;
  // Invalid actions discard their cloned state and journal. The opponent sees
  // only a visible caster; aim coordinates for non-damage abilities stay private.
  for(const side of [1,2])if(seenBy(s,u,side)){
    const own=side===u.side,aim=own&&id!==0&&id!==5&&!push&&tile(s,k)?k:u.pos;
    report(s,side,{kind:"skill",actor:id,from:u.pos,to:aim,push});
  }
  if (id === 0) {
    if (!Number.isInteger(k) || k < 1 || k >= (1<<roster.length) || (k & (1<<8))) return fail();
    const chosen = s.units.filter((x) => k & (1 << x.id));
    if (
      !chosen.length || chosen.length > (hasNode(u,0,8)?4:3) ||
      chosen.some((x) => !enemy.includes(x) || distance(u.pos, x.pos) > 3)
    )
      return fail();
    for (const x of chosen) {x.taunt=true;x.tauntWeak=hasNode(u,0,6);x.tauntVulnerable=hasNode(u,0,8);}
  } else if (id === 1 || id === 6 || id === 9 || id === 11) {
    if (
      !t ||
      t.id === 8 ||
      u.hit ||
      tile(s,u.pos).spawn ||
      !canHit(s, u, t, id === 6 ? 1 : 3) ||
      (u.taunt && t.id !== 0)
    )
      return fail();
    u.hit = true;
    u.exposed = forest(s,u.pos);
    strike(s, u, t, id === 6 ? 1.2 : id===9?1.4:1,"skill");
    if (id === 1 || id === 11) {
      if (t.hp) t.slow = 2;
    } else if(id===6) {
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
            a.hp / unitStats(a).hp - b.hp / unitStats(b).hp || a.id - b.id,
        )[0];
      if (ally) recover(s,ally, 6);
    }
    respond(s, u, t);
  } else if (id === 2) {
    if (range > (forest(s,u.pos) ? 4 : 3)) return fail();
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
          !tile(s,x.pos).spawn &&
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
        tile(s,t.pos).spawn ||
        range > 3 ||
        !visible(s, u.side, t)
      )
        return fail();
      displace(s, u, t, false);
    }
    wolf(s);
  } else if (id === 4) {
    if (range !== 1 || !empty(s, k) || getFeature(s,k) || s.holes.length >= 2) return fail();
    s.holes.push({ pos: k, hp: 20, done: false });
  } else if (id === 5) {
    if (u.rage) return fail();
    u.rage = 2;
    u.extended = false;
  } else if (id === 10) {
    if(u.guard&&u.hp===unitStats(u).hp)return fail();
    u.guard=true;recover(s,u,8);
  } else if (id === 7 || id===12) {
    if (
      !t ||
      t.side !== u.side ||
      t.id === 8 ||
      range > 3 ||
      ray(u.pos, k).some(z=>blockedRay(s,z))
    )
      return fail();
    if(id===7)t.hot=2;else recover(s,t,12);
  }
  u.ap -= cost;
  u.cd = id===0&&hasNode(u,0,4)?2:cds[id];
}
function castBranch(s:State,u:Unit,k:number,level:number){
 const n=activeBranch(u,level);
 if(!n||u.branchCd[level]||u.ap<n.ap!||u.under)throw Error("路线技能未解锁或冷却");
 if(n.target==="self"){
   if(k!==u.pos)throw Error("请选择自身");
   if(u.id===2&&level===4)u.moves+=2;
   else if(u.id===5&&level===4)recover(s,u,Math.floor(unitStats(u).hp*.2));
   else if(u.id===5&&level===8){if(u.hp<=1)throw Error("生命不足");u.hp-=Math.max(1,Math.floor(u.hp*.2));u.shield=Math.max(u.shield,Math.floor(unitStats(u).hp*.2));u.shieldTurns=2;}
   else throw Error("未实现技能");
 }else{
   const t=at(s,k);
   if(!t||t.id===8||u.hit||tile(s,u.pos).spawn||!canHit(s,u,t,n.range)||u.taunt&&t.id!==0||u.id===2&&level===4&&u.moved)throw Error("路线技能目标无效");
   u.hit=true;u.exposed=forest(s,u.pos);
   const mult=u.id===0?1.3:level===4?1.5:t.hp<unitStats(t).hp/2?(u.id===5?2.5:2.3):2;
   strike(s,u,t,mult,"skill");
   if(t.hp){
     if(u.id===0){t.weak=Math.max(t.weak,1);displace(s,u,t,true,1);wolf(s);}
     else if(level===4&&hasNode(u,0,6))t.weak=Math.max(t.weak,2);
     else if(level===8&&u.id===2)t.healCut=2;
   }
   if(u.id===5&&level===8&&!t.hp)u.ap=Math.min(8+n.ap!,u.ap+2);
   respond(s,u,t);
 }
 for(const side of [1,2])if(seenBy(s,u,side))report(s,side,{kind:"skill",actor:u.id,from:u.pos,to:u.pos,push:false});
 u.ap-=n.ap!;u.branchCd[level]=n.cd!;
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
  if(action==="exitHole")trapEntry(s,u);
}

export function view(s: State, side: number) {
  upgrade(s);
  const units = deployed(s).filter((u) =>
    u.under ? u.side === side : visible(s, side, u),
  );
  const sight = mapDef(s.mapId).tiles.flatMap((_, k) =>
    alive(s).some(
      (u) =>
        u.side === side &&
        distance(u.pos, k) <= unitStats(u).vis + Number(mountain(s,u.pos)) &&
        (!forest(s,k) || distance(u.pos, k) <= 1),
    )
      ? [k]
      : [],
  );
  const scan =
    side === s.units[2].side && s.scan.until > s.round
      ? [s.scan.pos, ...adjacent[s.scan.pos]].filter(k=>!!tile(s,k))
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
    mapId:s.mapId,
    objects:s.objects,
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
  const cell = Number.isInteger(k) ? tile(s,k) : null;
  if (u.under && action !== "exitHole" && action !== "end")
    throw Error("请先出洞");
  if (
    u.taunt &&
    action === "move" &&
    cell &&
    distance(k, s.units[0].pos) >= distance(u.pos, s.units[0].pos)
  )
    throw Error("嘲讽中");
  if(action==="interact")interact(s,u,k);
  else if (/^branch[468]$/.test(action)) castBranch(s,u,k,Number(action.slice(-1)));
  else if (action === "skill" || action === "push") cast(s, u, k, action === "push");
  else if (["enterHole", "exitHole", "removeHole"].includes(action))
    burrow(s, u, k, action);
  else if (
    action === "move" &&
    cell &&
    cell.ap &&
    !wallAt(s,k) &&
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
      u.moves--;u.moved=true;
      u.pos = k;
      moveReport(s,u,from,was);
      trapEntry(s,u);
      wolf(s);
    }
  } else if (
    action === "attack" &&
    cell &&
    !u.hit &&
    !tile(s,u.pos).spawn &&
    u.ap >= 2 &&
    u.skip !== s.round
  ) {
    const t = at(s, k);
    const hole = s.holes.find((h) => h.pos === k);
    if (u.taunt && t?.id !== 0) throw Error("嘲讽中");
    if(wallAt(s,k)){
      if(u.protection||distance(u.pos,k)>unitStats(u).rng||ray(u.pos,k).some(z=>blockedRay(s,z)||at(s,z)?.side===3-side))throw Error("不能攻击石墙");
      const f=getFeature(s,k)!,a=unitStats(u),old=f.hp!;
      f.hp=Math.max(0,old-damage([1,3,7,11,12].includes(u.id)?a.matk:a.atk*(u.rage?1.2:1),u.hp,a.hp,5));
      u.exposed=forest(s,u.pos);
      for(const side of [1,2]){
        const seen=seenBy(s,u,side);
        // Static structures and wall HP are public; never reveal hidden attacker coordinates.
        report(s,side,{kind:"wall",...(seen?{actor:u.id,from:u.pos}:{}),to:k,amount:old-f.hp,lethal:!f.hp});
      }
    }else if (hole) {
      if (
        u.protection ||
        u.side === s.units[4].side ||
        distance(u.pos, k) > unitStats(u).rng ||
        !view(s, side).holes.includes(hole) ||
        ray(u.pos, k).some(
          (z) => blockedRay(s,z) || at(s, z)?.side === s.units[4].side,
        )
      )
        throw Error("不能攻击洞口");
      const a = unitStats(u),oldHp=hole.hp;
      hole.hp -= damage(
        [1, 3, 7, 11, 12].includes(u.id) ? a.matk : a.atk * (u.rage ? 1.2 : 1),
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
      if(u.id===2&&t.id!==8&&hasNode(u,1,6))u.moves++;
      respond(s, u, t);
    }
    u.ap -= 2;
    u.hit = true;
    u.exposed = u.pos >= 0 && forest(s,u.pos);
  } else if (action === "guard" && u.id !== 8 && !u.guard && u.ap >= 2) {
    u.ap -= 2;
    u.guard = true;
    for(const side of [1,2])if(seenBy(s,u,side))report(s,side,{kind:"guard",actor:u.id,to:u.pos});
  } else if (
    action === "swap" &&
    tile(s,u.pos).spawn &&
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
    if(u.shieldTurns&&!--u.shieldTurns)u.shield=0;
    u.taunt = false;u.tauntWeak=false;u.tauntVulnerable=false;
    for (const key of ["slow", "rage", "mark","weak","healCut"] as const) if (u[key]) u[key]--;
    u.protection = false;
    u.ap = 0;
    advance(s);
  }
  s.version++;
  return s;
}

