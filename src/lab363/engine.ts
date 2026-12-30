// Generated from src/hex.ts SHA256 cdab1a6db4d0f17ee24454e6a444765d592c14f72bd7d322723e5932723c7c33; candidate-only, not used by server.
import {movementRoutes,validateMovePath} from "../movement.js";
import {newMetrics,metricAct,metricDamage,metricHeal,metricDeath,metricAltar,finishedReport,newTacticalMetrics,tacticalSpend,tacticalAction,tacticalUnused,tacticalScore,type ActionKind} from "../matchStats.js";
import {gearOf,gearState,hasGear,unused,useGear,aimRange,penetration,skillCost,stepCost,gearActions,isMagic,isSpell} from "../equipment.js";
import {applyPoints,defaultBuild,hasNode,activeBranch,attacks,unpackTargets,type HeroBuild,validBuild} from "../growth.js";
import {statuses310,migrate310,totalShield,ward,absorb,slow,strongestSlow,type Zone} from "../status310.js";
import { map, rules } from "../catalog.js";
import { damage, heroes } from "../rules.js";
import {DEFAULT_MAP,mapDef,extendedTiles,newFeatures,onBoard,wallAt,getFeature,conceal,terrainDefense,heightMultiplier,type MapId} from "../mapFeatures.js";
import {appendEvent, type Journal, type EventData, type StrikeKind} from "../battleEvents.js";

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
// 3x3 axial rhombus: player selects one of three pairs of hex axes.
// Clip only cells outside the selected map, never change the intended orientation.
export function ballCells(mapId:MapId,center:number,axis:number){
 const board=mapDef(mapId).tiles,c=board[center];if(!c||!onBoard(mapId,center)||!Number.isInteger(axis)||axis<0||axis>2)return [];
 const dirs=[[1,0],[0,1],[-1,1]],a=dirs[axis],b=dirs[(axis+1)%3];
 return board.flatMap((t,k)=>{if(!onBoard(mapId,k))return [];for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(t.q===c.q+i*a[0]+j*b[0]&&t.r===c.r+i*a[1]+j*b[1])return [k];return [];});
}
function inZone(z:Zone,pos:number){return z.cells?z.cells.includes(pos):distance(z.pos,pos)<=z.radius;}
// Static geometry only: terrain, visibility and occupants are evaluated by callers.
const rayCache = new Map<number,readonly number[]>();
export function ray(a: number, b: number) {
  const key=a*cells.length+b;
  const valid=Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b>=0&&a<cells.length&&b<cells.length;
  const cached=valid?rayCache.get(key):undefined;
  if(cached)return [...cached];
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
  const result=[...out];
  if(valid)rayCache.set(key,result);
  return [...result];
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
  wolfRecall:false,
});
export type LabProfile="reference"|"soulCommand"|"markRetreat"|"fort"|"iceGear"|"tenacityGear";
export type Lineup={starters:number[];bench:number[];builds?:Record<number,HeroBuild>};
export function unitStats(u:{id:number;build?:HeroBuild;wolfFragile?:boolean}){
 const base=applyPoints(roster[u.id],u.id===8?u.build?.wolf:u.build?.points);
 const g=gearOf(u).bonus;return {...base,hp:Math.max(1,base.hp+g.hp),atk:base.atk+g.atk+(u.id===0&&hasNode(u,1,6)?2:0),matk:base.matk+g.matk,def:u.wolfFragile?1:base.def+g.def,mdef:base.mdef+g.mdef,spd:Math.max(1,base.spd+g.spd),mov:base.mov+g.mov,vis:base.vis+g.vis};
}
export const unitLevel=(u:{build?:HeroBuild})=>u.build?.level??2;
export function attackStat(u:{id:number;build?:HeroBuild;weak?:number;rage?:number},magic:boolean){
 const a=unitStats(u);return Math.max(0,(magic?a.matk:a.atk)-(u.weak?2:0))*(magic?1:u.rage?1.2:1);
}

export function fresh(mapId: MapId=DEFAULT_MAP, lineups?:[Lineup,Lineup],options?:{mode:1|3|5;positions?:[number[],number[]];labProfile?:LabProfile}) {
  const units = roster.map((h, id) => {
    const sides=lineups??[{starters:[2,0,7],bench:[4]},{starters:[5,3,6],bench:[1]}];
    const side=id===8?sides.findIndex(l=>l.starters.includes(1)||l.bench.includes(1))+1:sides.findIndex(l=>l.starters.includes(id)||l.bench.includes(id))+1;
    const slot=side?sides[side-1].starters.indexOf(id):-1;
    const owner=id===8?1:id;
    const candidate=side?sides[side-1].builds?.[owner]:undefined;
    const build=validBuild(owner,candidate)?structuredClone(candidate):defaultBuild(owner);
    return {
      id,build,branchCd:{} as Record<number,number>,weak:0,healCut:0,shield:0,shieldTurns:0,bloodHealRound:0,moved:false,tauntWeak:false,tauntVulnerable:false,
      side,
      pos: slot < 0 ? -1 : (options?.positions?.[side-1]??spawn(side,mapId))[slot],
      hp: unitStats({id,build}).hp,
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
      ...effects(),...statuses310(),...gearState(h.ap),
    };
  });
  const s = {
    units,
    labProfile:options?.labProfile??"reference" as LabProfile,
    mapId,
    actionRulesVersion:349,
    mode:options?.mode??3 as 1|3|5,
    objects:newFeatures(mapId),
    round: 1,
    score: [0, 0],
    order: [] as number[],
    winner: 0,
    version: 0,
    holes: [] as { pos: number; hp: number; done: boolean }[],
    scan: { pos: -1, until: 0 },
    history: [[],[]] as Journal,
    metrics:newMetrics(),
    zones:[] as Zone[],
    practiceBuilds: [lineups?.[0].builds??{},lineups?.[1].builds??{}] as [Record<number,HeroBuild>,Record<number,HeroBuild>],
  };
  for(const u of s.units)if(u.pos>=0)deployGear(s,u);
  startRound(s);
  return s;
}
type State = ReturnType<typeof fresh>;
type Unit = State["units"][number];
// Record actual debits at the point of payment, not net AP differences (refunds and turn reset may intervene).
function spend(s:State,u:Unit,kind:ActionKind,cost:number){u.ap-=cost;tacticalSpend(s.metrics.tactical!,u,kind,cost);}
export function upgrade(s: State) {
  s.mapId ??= "classic";s.mode??=3;
  s.objects ??= newFeatures(s.mapId);
  s.holes ??= [];s.zones??=[];
  s.history ??= [[],[]];
  s.metrics??=newMetrics(s.version);s.metrics.tactical??=newTacticalMetrics(s.version);
  s.scan ??= { pos: -1, until: 0 };
  for (const u of s.units) {migrate310(u);for(const [k,v] of Object.entries(gearState(roster[u.id].ap)))if((u as any)[k]===undefined)Object.assign(u,{[k]:v});if (u.cd === undefined) Object.assign(u, effects());u.interacted ??= false;u.wolfRecall??=false;u.build??=defaultBuild(u.id===8?1:u.id);u.branchCd??={};u.shield??=0;u.shieldTurns??=0;u.bloodHealRound??=0;u.weak??=0;u.healCut??=0;u.moved??=false;u.tauntWeak??=false;u.tauntVulnerable??=false;}
  // Migrate legacy saved battles once. Preserve the AP already spent by the active unit.
  if(s.actionRulesVersion!==349){
    const active=s.units[s.order[0]];
    if(active){const oldBase=active.id===8?4:8;active.ap=Math.max(0,active.ap+roster[active.id].ap-oldBase);}
    for(const u of s.units){u.gearAP=roster[u.id].ap;u.guard=false;}
    s.actionRulesVersion=349;
  }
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
function deployGear(s:State,u:Unit){
 if(hasGear(u,"开场盾")&&unused(u,"开场盾")){useGear(u,"开场盾");if(s.round<=2)ward(u,"gearOpen",5,9999);}
}
function enter(s: State, u: Unit, k: number) {
  const from=u.pos,was=seenSides(s,u);
  u.pos = k;
  u.protection = true;
  u.guard = u.exposed = false;
  u.ap = 0;
  u.ready = s.round;deployGear(s,u);
  moveReport(s,u,from,was);
}
function wolf(s: State) {
  const w = s.units[8],
    b = s.units[1];
  const from=w.pos,was=seenSides(s,w);
  if (b.pos < 0||b.hp<=0) {
    if(w.pos>=0&&w.hp>0)w.wolfRecall=true;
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
    if(w.pos>=0&&w.hp>0)w.wolfRecall=true;
    w.pos = -1;
    moveReport(s,w,from,was);
    return;
  }
  if (w.pos < 0) {
    // Returning from a forced recall is not a death/respawn and must not grant healing.
    if(!w.wolfRecall)w.hp = unitStats(w).hp;
    w.skip = s.round;
    w.protection = false;
  }
  w.wolfRecall=false;w.pos = k;
  moveReport(s,w,from,was);trapEntry(s,w);if(w.hp)zoneStep(s,w);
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
      s.mode - deployed(s).filter((u) => u.side === side && u.id !== 8).length;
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
  u.gearAim=false;u.gearFree=false;u.gearEscape=hasGear(u,"脱战步")&&alive(s).some(v=>v.side!==u.side&&distance(v.pos,u.pos)===1);
  u.wards=u.wards.filter(w=>!w.start);u.wolfFragile=false;u.guardedWolf=false;
  u.rootShares=0;u.hunt=false;u.movedCount=0;u.movePenalty=0;
  if(u.bleed){u.bleed--;directDamage(s,u,3,s.units[5]);if(!u.hp){advance(s);return;}}
  if(u.burn){u.burn--;directDamage(s,u,u.burnDamage,s.units[11]);if(!u.burn)u.burnDamage=0;if(!u.hp){advance(s);return;}}
  if(u.id===3)detonateBall(s,u);
  if(!u.hp){advance(s);return;}
  s.zones=s.zones.filter(z=>z.owner!==u.id||--z.turns>0);
  s.objects=s.objects.filter(f=>f.owner!==u.id||(f.turns=Math.max(0,(f.turns??1)-1))>0);
  fireStep(s,u);if(!u.hp){advance(s);return;}
  u.ap = unitStats(u).ap;u.gearAP=u.ap;
  u.cd = Math.max(0, u.cd - 1);
  for(const key of Object.keys(u.branchCd))u.branchCd[Number(key)]=Math.max(0,u.branchCd[Number(key)]-1);
  u.moved=false;u.bloodHealRound=0;
  u.exited = u.entered = u.interacted = false;
  if (u.hot) {
    recover(s, u, u.hotAmount,s.units[7]);
    u.hot--;
  }
  if (u.id === 4) for (const h of s.holes) h.done = true;
  u.moves = unitStats(u).mov;refreshMove(s,u);
  u.guard = u.hit = u.counter = u.exposed = false;
  if(s.labProfile==="soulCommand"&&u.id===8&&s.units[1].gearUsed.studySoulCommand!==s.round-1)u.hit=true;
  if(u.stun){u.stun--;u.ap=0;u.protection=false;tickEnd(u);for(const key of ["slow","rage","mark","weak","healCut"] as const)if(u[key])u[key]--;u.taunt=u.tauntWeak=u.tauntVulnerable=false;advance(s);}
}
function advance(s: State) {
  if(s.winner)return;
  s.order.shift();
  while (s.order.length && s.units[s.order[0]].pos < 0) s.order.shift();
  if (s.order.length) {
    begin(s);
    return;
  }
  do {
    const occupants=alive(s).filter(u=>u.id!==8&&!u.protection&&tile(s,u.pos).zone);
    const counts=[1,2].map(side=>occupants.filter(u=>u.side===side).length);
    if(s.mode!==1)metricAltar(s.metrics,occupants,counts[0]===counts[1]?0:counts[0]>counts[1]?1:2);
    if (s.mode!==1 && counts[0] !== counts[1]) {
      const i = counts[0] > counts[1] ? 0 : 1;
      s.score[i]++;tacticalScore(s.metrics.tactical!,s.round,s.version+1,i+1,s.score);
      for(const side of [1,2])report(s,side,{kind:"score",side:i+1,amount:s.score[i]});
      if (s.score[i] >= map.win) {
        s.winner = i + 1;
        return;
      }
    }
    s.round++;if(s.round===3)for(const u of s.units)u.wards=u.wards.filter(w=>w.source!=="gearOpen");
    startRound(s);
  } while (!s.order.length&&!s.winner);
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
function activeZones(s:State,u:Unit,kind?:Zone["kind"]){return s.zones.filter(z=>(!kind||z.kind===kind)&&u.pos>=0&&inZone(z,u.pos));}
function refreshMove(s:State,u:Unit){
 const penalty=Math.max(strongestSlow(u),...activeZones(s,u,"gravity").filter(z=>z.side!==u.side).map(()=>2),...activeZones(s,u,"ball").map(()=>1),0);
 // Do not refund already spent movement. Keep independent bonus MOV.
 if(penalty>u.movePenalty){const base=unitStats(u).mov;u.moves=Math.max(0,u.moves-(Math.min(Math.max(0,base-1),penalty)-Math.min(Math.max(0,base-1),u.movePenalty)));u.movePenalty=penalty;}
}
function fireStep(s:State,u:Unit){
 if(u.pos<0||!u.hp||u.protection||tile(s,u.pos).spawn)return;
 for(const z of activeZones(s,u,"fire")){z.hits??={};z.lastRound??={};
  if((z.hits[u.id]??0)>=2||z.lastRound[u.id]===s.round)continue;
  z.hits[u.id]=(z.hits[u.id]??0)+1;z.lastRound[u.id]=s.round;
  directDamage(s,u,z.value,s.units[z.owner]);if(!u.hp)return;if(z.slow)slow(u,"fire",1,1);
 }
}
function zoneStep(s:State,u:Unit){
 fireStep(s,u);if(!u.hp)return;
 for(const z of activeZones(s,u)){
  if(z.side!==u.side&&z.kind==="ice")slow(u,"ice",2,1);
  if(z.side!==u.side&&z.kind==="wood")slow(u,"wood",1,1);
  if(z.side===u.side&&z.kind==="wood"&&u.id!==8&&!z.granted.includes(u.id)){ward(u,"wood",z.value,2);z.granted.push(u.id);}
 }
 if(s.order[0]===u.id)refreshMove(s,u);
}
function tickEnd(u:Unit){
 if(u.shieldTurns&&!--u.shieldTurns)u.shield=0;
 u.wards=u.wards.filter(w=>w.start||--w.turns>0);
 u.slows=u.slows.filter(x=>--x.turns>0);
 if(u.root)u.root--;u.extraMoveAP=0;if(u.magicBreak)u.magicBreak--;if(u.woundTurns&&!--u.woundTurns)u.wound=0;
}
function beforeGear(t:Unit,d:number){
 if(d>0&&hasGear(t,"铁壁4")&&unused(t,"铁壁4")){useGear(t,"铁壁4");ward(t,"gearIron",5,9999);}
}
function afterGear(t:Unit,old:number){
 if(t.hp>0&&old>unitStats(t).hp/2&&t.hp<=unitStats(t).hp/2&&hasGear(t,"应急盾")&&unused(t,"应急盾")){useGear(t,"应急盾");ward(t,"gearEmergency",5,1,true);}
}
function directDamage(s:State,t:Unit,d:number,source?:Unit){
 if(!t.hp||t.pos<0)return;
 const old=t.hp,pos=t.pos,seen=seenSides(s,t);beforeGear(t,d);t.hp=Math.max(0,t.hp-absorb(t,d));afterGear(t,old);
 metricDamage(s.metrics,t,old-t.hp,source,!t.hp);
 for(const side of [1,2])if(seen[side-1])report(s,side,{kind:"strike",strike:"skill",target:t.id,to:pos,amount:old-t.hp,lethal:!t.hp});
 if(!t.hp)kill(s,t);
}
function strike(s: State, u: Unit, t: Unit, mult: number, kind:StrikeKind="attack",opts:{flat?:number;snapshot?:{hp:number;attack:number};noHunt?:boolean;origin?:number;delayed?:boolean}={}) {
  const from=opts.origin??u.pos,to=t.pos,oldHp=t.hp,actorSeen=seenSides(s,u),targetSeen=seenSides(s,t);
  const a = unitStats(u),
    b = unitStats(t),
    magic = isMagic(u.id);
  const basic=kind==="attack",range=distance(from,to),pen=penetration(u,magic,basic,range,opts.flat??0);
  const env = terrainDefense(tile(s,t.pos).terrain);
  const thorn=t.wards.some(w=>w.source==="thorn"&&w.amount>0);
  const hp=opts.snapshot?.hp??u.hp;
  const hunt=u.id===4&&u.hunt&&hasNode(u,0,6)&&(kind==="attack"||kind==="skill")&&!opts.noHunt;
  if(hunt)u.hunt=false;
  const raw = damage(
    opts.snapshot?.attack??(attackStat(u,magic)+(u.id===8&&kind==="attack"&&hasNode(u,0,6)&&s.units[1].pos>=0&&canHit(s,s.units[1],t)?2:0)),
    hp,
    a.hp,
    (magic ? Math.max(0,b.mdef-(t.magicBreak?2:0)) : b.def),
    pen.percent,
    pen.flat,
    env,
    mult*(s.labProfile==="markRetreat"&&u.id===2&&basic&&t.mark>0?1.35:1)*(s.labProfile==="fort"&&u.id===12&&basic&&s.objects.some(f=>f.kind==="wall"&&f.owner===12&&f.hp&&distance(u.pos,f.pos)===1)?1.4:1)*(hunt?(t.hp<b.hp/2?1.4:1.3):1)*(activeZones(s,t,"wood").some(z=>z.side===t.side)?.85:1)*(u.id===8&&kind==="attack"&&t.id!==8&&hasNode(u,0,4)?1.3+(hasNode(u,0,8)&&t.hp<b.hp/2?.15:0):1)*(u.tauntWeak?0.7:1)*(t.tauntVulnerable?1.2:1)*(u.id===5&&hasNode(u,0,6)&&t.hp<b.hp/2?1.15:1)*(t.id===5&&hasNode(t,1,6)&&t.hp<b.hp/2?.85:1)*heightMultiplier(s.mapId,tile(s,from).terrain,tile(s,t.pos).terrain),
  );
  const crit=basic&&gearOf(u).bonus.crit>0&&Math.random()<gearOf(u).bonus.crit/100;
  const rolled=raw===0?0:Math.max(1,Math.floor(raw*(crit?1.5:1)*(0.95+0.1*Math.random())));
  if(basic){if(hasGear(u,"首击破防"))useGear(u,"首击破防");if(range>=2&&hasGear(u,"猎手4"))useGear(u,"猎手4");}
  beforeGear(t,rolled);let rem=absorb(t,rolled,magic);
  const leaf=s.units[6];
  if(rem>0&&t.id!==6&&t.id!==8&&leaf.hp>=unitStats(leaf).hp*.2&&leaf.pos>=0&&!leaf.under&&leaf.side===t.side&&hasNode(leaf,1,6)&&leaf.rootShares<2&&distance(leaf.pos,t.pos)===1){
   const share=Math.floor(rem*.3);if(share>0){rem-=share;leaf.rootShares++;directDamage(s,leaf,share,u);}
  }
  t.hp=Math.max(0,t.hp-rem);afterGear(t,oldHp);
  const dealt=oldHp-t.hp;
  metricDamage(s.metrics,t,dealt,u,!t.hp);
  if(basic&&u.hp>0&&dealt>0){
   if(u.gearLifestealRound!==s.round){u.gearLifestealRound=s.round;u.gearLifesteal=0;}
   let healing=hasGear(u,"汲取")?Math.min(3,Math.floor(dealt*.2)):0;
   if(hasGear(u,"嗜血")&&unused(u,"嗜血",s.round)){useGear(u,"嗜血",s.round);healing+=Math.min(5,Math.floor(dealt*.15));}
   const capped=Math.min(5-u.gearLifesteal,healing);if(capped>0){u.gearLifesteal+=capped;recover(s,u,capped);}
   if(hasGear(u,"回能")&&unused(u,"回能",s.round)){useGear(u,"回能",s.round);u.ap=Math.min(u.gearAP+2,u.ap+1);}
  }
  const chase=basic&&dealt>0&&t.hp>0&&oldHp<b.hp/2&&hasGear(u,"追猎")&&unused(u,"追猎",s.round);
  const reflect=dealt>0&&!opts.delayed&&range===1&&melee(u)&&hasGear(t,"反伤")&&unused(t,"反伤",s.round);
  if(reflect)useGear(t,"反伤",s.round);

  if(u.id===8&&kind==="attack"&&hasNode(u,0,4)&&t.id!==8&&t.hp)slow(t,"wolf",2,1);
  for(const side of [1,2]){
    const a=actorSeen[side-1],b=targetSeen[side-1];
    if(a||b)report(s,side,{kind:"strike",strike:kind,...(a?{actor:u.id,from}:{}),
      ...(b?{target:t.id,to,amount:oldHp-t.hp,lethal:t.hp===0,...(crit?{critical:true}:{})}:{})});
  }
  if (!t.hp) {
    if (u.rage && !u.extended && t.id !== 8) {
      u.rage++;
      u.extended = true;
    }
    kill(s,t);
    if(u.id===5&&hasNode(u,0,6)&&t.id!==8&&u.bloodHealRound!==s.round){u.bloodHealRound=s.round;recover(s,u,Math.floor(a.hp*.15));}
  }
  if(chase){useGear(u,"追猎",s.round);directDamage(s,t,2,u);}
  if(reflect&&u.hp&&u.pos>=0)directDamage(s,u,2,t);
  if(!opts.delayed&&thorn&&u.hp&&u.pos>=0&&melee(u)&&distance(from,to)===1&&(kind==="attack"||kind==="skill"))directDamage(s,u,2,t);
}
function detonateBall(s:State,u:Unit){
 const field=s.zones.find(z=>z.owner===u.id&&z.kind==="ball");if(!field)return;
 s.zones=s.zones.filter(z=>z!==field);
 const snapshot={hp:u.hp,attack:attackStat(u,true)},origin=u.pos;
 // Snapshot valid targets and their positions before damage; no displacement until all damage resolves.
 const victims=alive(s).filter(t=>t.id!==8&&!t.protection&&!tile(s,t.pos).spawn&&inZone(field,t.pos)).sort((a,b)=>a.id-b.id);
 for(const t of victims){if(t.hp&&t.pos>=0)strike(s,u,t,1,"skill",{snapshot:{...snapshot,attack:snapshot.attack*field.value},origin,delayed:true});}
 for(const t of victims){
  if(!t.hp||t.pos<0)continue;
  if(field.collapse&&t.side!==field.side)slow(t,"collapse",1,1);
  const legal=adjacent[t.pos].filter(k=>!!tile(s,k)&&empty(s,k));
  if(legal.length&&hasGear(t,"稳固")&&unused(t,"稳固")){useGear(t,"稳固");continue;}
  if(legal.length){const from=t.pos,seen=seenSides(s,t);t.pos=legal[Math.floor(Math.random()*legal.length)];moveReport(s,t,from,seen);trapEntry(s,t);if(t.hp)zoneStep(s,t);}
 }
 wolf(s);
}
function kill(s:State,t:Unit){
    if (t.id === 0) clearTaunt(s);
    const wolfGuard=t.id===8&&t.guardedWolf;
    s.zones=s.zones.filter(z=>z.owner!==t.id);s.objects=s.objects.filter(f=>f.owner!==t.id);
    Object.assign(t, effects(),statuses310(), { cd: t.cd,shield:0,shieldTurns:0,weak:0,healCut:0,tauntWeak:false,tauntVulnerable:false });
    t.pos = -1;
    t.deaths++;metricDeath(s.metrics,t);
    if(s.mode===1&&t.id!==8&&!s.winner)s.winner=3-t.side;
    t.ready = t.id===8?s.round+Math.max(1,(unitLevel(t)>=2?2:3)-(wolfGuard?1:0)):s.round+1+Math.min(t.deaths+1,5);
    if (t.id === 1) {
      const w=s.units[8],from=w.pos,was=seenSides(s,w);
      w.pos=-1;w.ready=s.round;w.wolfRecall=false;w.wards=[];w.shield=0;moveReport(s,w,from,was);
    }
}
function trapEntry(s:State,u:Unit){
  if(u.pos<0||u.hp<=0||u.under||getFeature(s,u.pos)?.kind!=="trap")return;
  const k=u.pos,old=u.hp,seen=seenSides(s,u);
  u.hp=Math.max(0,u.hp-8);afterGear(u,old);metricDamage(s.metrics,u,old-u.hp);
  for(const side of [1,2])if(seen[side-1])report(s,side,{kind:"trap",target:u.id,to:k,amount:old-u.hp,lethal:!u.hp});
  if(!u.hp)kill(s,u);
}
function interact(s:State,u:Unit,k:number){
  const f=getFeature(s,k);
  if(!f||u.pos!==k||u.interacted||u.ap<2||u.taunt||u.under||u.protection||u.id===8)throw Error("机关不可用");
  if(f.kind==="portal"){
    if(u.root)throw Error("空间禁锢");
    const to=f.link!;
    if(!empty(s,to))throw Error("传送终点不可用");
    const from=u.pos,was=seenSides(s,u);u.pos=to;
    for(const side of [1,2]){
      const before=was[side-1],after=seenBy(s,u,side);
      if(before||after)report(s,side,{kind:"portal",actor:u.id,...(before?{from}:{}),...(after?{to}: {})});
    }
  }else if(f.kind==="spring"){
    if((f.readyRound??1)>s.round||u.hp>=unitStats(u).hp)throw Error("圣泉不可用");
    f.readyRound=s.round+2;recover(s,u,12,null);
    for(const side of [1,2])if(seenBy(s,u,side))report(s,side,{kind:"spring",actor:u.id,to:k});
  }else throw Error("机关不可用");
  spend(s,u,"interact",2);u.interacted=true;
  if(f.kind==="portal"){zoneStep(s,u);wolf(s);}
}
export const costs = [2, 2, 2, 2, 3, 2, 3, 2, 0, 2, 2, 3, 2];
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
  "", "自身或1格友军获得12魔法护盾，持续2次目标行动。",
  "瞬移2格内可见合法空地，不扣MOV，落地触发陷阱。","110%法攻，灼烧两次各2点。",
  "相邻空格建造18HP路障，阻碍移动与视线，持续2次自身行动。",
];
function recover(s:State,t: Unit, amount: number,source:Unit|null=t) {
  if(t.hp<=0)return;
  const old=t.hp;
  t.hp = Math.min(
    unitStats(t).hp,
    t.hp + Math.floor(amount * (1-(t.rage?.2:0)+(t.id===5&&hasNode(t,1,6)?.2:0))*(1-Math.max(t.healCut?.5:0,t.wound))+1e-9),
  );
  metricHeal(s.metrics,t,t.hp-old,source??undefined);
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
export const labIceCells=[62,63,64,75] as readonly number[];
export function labApplyControl(s:State,t:State["units"][number],kind:"root"|"stun",duration:number){
 if(s.labProfile!=="tenacityGear"){t[kind]=kind==="stun"?duration:Math.max(t[kind],duration);return;}
 const added=Math.max(0,duration-t[kind]),percent=Math.min(20,gearOf(t).bonus.tenacity);
 if(!added)return;
 const total=(t.gearUsed.studyTenacityCredit??0)+added*percent,cut=Math.min(added,Math.floor(total/100));
 t[kind]+=added-cut;t.gearUsed.studyTenacityCredit=total-cut*100;
 t.gearUsed.studyTenacityBlocked=(t.gearUsed.studyTenacityBlocked??0)+cut;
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
  if (u.hp&&u.pos>=0&&t.hp && !t.counter && [0, 4, 5, 10].includes(t.id) && canHit(s, t, u)) {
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
    if (next === undefined || !empty(s, next)) return next!==undefined&&(mountain(s,next)||!tile(s,next)?.ap);
    if(i===0&&hasGear(t,"稳固")&&unused(t,"稳固")){useGear(t,"稳固");steps--;if(steps===0)return;}
    const prev=t.pos,before=seenSides(s,t);t.pos = next;
    moveReport(s,t,prev,before);trapEntry(s,t);if(!t.hp)break;zoneStep(s,t);
  }
}
function allies(s:State,u:Unit,r:number,origin=u.pos){return alive(s).filter(x=>x.side===u.side&&x.id!==8&&distance(origin,x.pos)<=r).sort((a,b)=>a.hp/unitStats(a).hp-b.hp/unitStats(b).hp||distance(origin,a.pos)-distance(origin,b.pos)||a.id-b.id);}
function leafHeal(s:State,u:Unit,core:boolean){
 const amount=unitStats(u).matk*(core?1:.5),others=allies(s,u,1).filter(x=>x!==u);
 recover(s,u,amount*(core&&hasNode(u,0,6)&&!others.length?1.5:1));if(others[0])recover(s,others[0],amount,u);
 if(core&&hasNode(u,0,6)&&others[1])recover(s,others[1],amount*.5,u);
}
function cast(s: State, u: Unit, k: number, push: boolean) {
  const id = u.id,
    cost = skillCost(u,costs[id],isSpell(id)),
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
    range = onBoard(s.mapId,k)&&tile(s,k) ? distance(u.pos, k) : Infinity;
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
  } else if (id === 1 || id === 6 || id === 11) {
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
    strike(s, u, t, id === 6 ? 1.2 : id===11?1.1:1,"skill");
    if(id===11){if(t.hp){t.burn=2;t.burnDamage=Math.max(t.burnDamage,hasNode(u,0,4)?3:2);}} else if (id === 1) {
      if(s.labProfile==="soulCommand")u.gearUsed.studySoulCommand=s.round;
      if (t.hp) t.slow = 2;
    } else if(id===6) {
      leafHeal(s,u,true);
    }
    respond(s, u, t);
  } else if (id === 2) {
    if (range > (forest(s,u.pos) ? 4 : 3)) return fail();
    s.scan = { pos: k, until: s.round + 2 };
    for (const x of alive(s))
      if (x.side !== u.side && x.id !== 8 && distance(k, x.pos) <= 1)
        x.mark = 2;
  } else if (id === 3) {
    if(u.root)return fail();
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
        range > (hasNode(u,0,4)?4:3) ||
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
  } else if(id===9){
    if(!t||t.id===8||t.side!==u.side||range>(hasNode(u,0,6)?2:1)||ray(u.pos,k).some(z=>blockedRay(s,z)))return fail();
    ward(t,"mirror",hasNode(u,0,6)?16:12,2,false,true);
  } else if(id===10){
    if(u.root||u.taunt||u.protection||u.gearAim||range<1||range>2||!empty(s,k)||!cellSight(s,u,k)||!sightLine(s,u,k))return fail();
    const from=u.pos,seen=seenSides(s,u);u.pos=k;u.moved=true;moveReport(s,u,from,seen);trapEntry(s,u);if(u.hp)zoneStep(s,u);wolf(s);
  } else if(id===12){
    if(u.protection||u.taunt||(u.branchCd[8]&&hasNode(u,0,8))||!buildWalls(s,u,[k],hasNode(u,0,4)?22:18,hasNode(u,0,4)?2:1))return fail();
  } else if (id === 7) {
    if (
      !t ||
      t.side !== u.side ||
      t.id === 8 ||
      range > 3 ||
      ray(u.pos, k).some(z=>blockedRay(s,z))
    )
      return fail();
    {const amount=unitStats(u).matk*.6;t.hot=2;t.hotAmount=amount;
      if(hasNode(u,1,6)){const second=allies(s,u,3).find(x=>x!==t&&!ray(u.pos,x.pos).some(z=>blockedRay(s,z)));if(second){second.hot=2;second.hotAmount=amount*.6;}}
    }
  }
  spend(s,u,"skill",cost);if(isSpell(id)&&hasGear(u,"秘法4"))useGear(u,"秘法4");
  u.cd = (id===0||id===3||id===9)&&hasNode(u,0,4)?2:cds[id];
}
function cellSight(s:State,u:Unit,k:number){
 if(!onBoard(s.mapId,k))return false;
 return alive(s).some(v=>v.side===u.side&&distance(v.pos,k)<=unitStats(v).vis+Number(mountain(s,v.pos))&&(!forest(s,k)||distance(v.pos,k)<=1));
}
function sightLine(s:State,u:Unit,k:number){return !ray(u.pos,k).some(z=>blockedRay(s,z));}
function connected(s:State,extra:number[]){
 const tiles=mapDef(s.mapId).tiles,blocked=new Set([...extra,...s.objects.filter(f=>f.kind==="wall"&&f.hp).map(f=>f.pos)]);
 for(const side of [1,2]){
  const queue=spawn(side,s.mapId).filter(k=>!blocked.has(k)),seen=new Set(queue);
  let reaches=false;
  for(let i=0;i<queue.length;i++){const k=queue[i];if(tiles[k].zone||s.mode===1&&tiles[k].q===0&&tiles[k].r===0){reaches=true;break;}for(const n of adjacent[k])if(tiles[n]?.ap&&!blocked.has(n)&&!seen.has(n)&&(!tiles[n].spawn||tiles[n].spawn===home(side))){seen.add(n);queue.push(n);}}
  if(!reaches)return false;
 }
 return true;
}
function buildWalls(s:State,u:Unit,ks:number[],hp:number,range:number){
 if(new Set(ks).size!==ks.length||s.objects.some(f=>f.owner===u.id&&f.hp)||ks.some(k=>!tile(s,k)||tile(s,k).zone||!empty(s,k)||(getFeature(s,k)&&!(getFeature(s,k)?.owner===u.id&&!getFeature(s,k)?.hp))||distance(u.pos,k)>range||!cellSight(s,u,k)||!sightLine(s,u,k))||!connected(s,ks))return false;
 s.objects=s.objects.filter(f=>!(f.owner===u.id&&!f.hp));for(const pos of ks)s.objects.push({kind:"wall",pos,hp,maxHP:hp,owner:u.id,turns:2});return true;
}
function stripShield(t:Unit,amount:number){for(const w of t.wards){const d=Math.min(w.amount,amount);w.amount-=d;amount-=d;}t.wards=t.wards.filter(w=>w.amount>0);t.shield=Math.max(0,t.shield-amount);}
export function lineCells(mapId:MapId,center:number,axis:number){
 const board=mapDef(mapId).tiles,c=board[center],d=[[1,0],[0,1],[-1,1]][axis];if(!c||!d)return [];
 return [-1,0,1].map(i=>board.findIndex(t=>t.q===c.q+i*d[0]&&t.r===c.r+i*d[1])).filter(k=>k>=0&&onBoard(mapId,k));
}
function newBranch(s:State,u:Unit,k:number,level:number){
 const n=activeBranch(u,level),fail=()=>{throw Error("第三批技能目标或冷却无效")};
 if(!n||u.branchCd[level]||u.ap<skillCost(u,n.ap!,isSpell(u.id))||u.under)return fail();
 const offensive=attacks(n),t=at(s,k);
 if(offensive&&(u.hit||u.protection||tile(s,u.pos).spawn||u.skip===s.round))return fail();
 const enemy=!!t&&t.id!==8&&canHit(s,u,t,n.range??1)&&(!u.taunt||t.id===0);
 const structure=getFeature(s,k),shootWall=u.id===12&&level===4&&n.route===1&&structure?.kind==="wall"&&!!structure.hp&&structure.owner!==u.id&&!u.taunt&&distance(u.pos,k)<=3&&sightLine(s,u,k);
 if(n.target==="enemy"&&!enemy&&!shootWall)return fail();
 if(n.target==="self"&&k!==u.pos)return fail();
 if(u.id===11&&n.route===0&&(u.branchCd[6]||u.branchCd[8]))return fail();
 if(u.id===11&&n.route===1&&(u.branchCd[4]||u.branchCd[8]||s.zones.some(z=>z.kind==="fire"&&z.owner===u.id)))return fail();
 if(u.id===12&&n.route===0&&level===8&&(u.cd||u.taunt||u.protection))return fail();
 let fieldCells:number[]=[];
 if(n.target==="area"||n.target==="line"){
  const [center,axis]=n.target==="line"?unpackTargets(k):[k,0];
  if(!tile(s,center)||distance(u.pos,center)>3||!cellSight(s,u,center)||!sightLine(s,u,center)||u.taunt)return fail();
  fieldCells=n.target==="line"?lineCells(s.mapId,center,axis):mapDef(s.mapId).tiles.flatMap((_,p)=>distance(center,p)<=1?[p]:[]);
  if(n.target==="line"&&(fieldCells.length!==3||fieldCells.some(p=>distance(u.pos,p)>3||!cellSight(s,u,p))))return fail();
 }
 if(n.target==="structure"&&(!structure||structure.owner!==u.id||!structure.hp||structure.hp>=(structure.maxHP??0)||distance(u.pos,k)>2||!sightLine(s,u,k)))return fail();
 if(n.target==="pairCells"){
  if(!Number.isInteger(k)||k<0||k>=65536||!buildWalls(s,u,[...unpackTargets(k)],12,2))return fail();
 }
 spend(s,u,("branch"+level) as ActionKind,skillCost(u,n.ap!,isSpell(u.id)));if(isSpell(u.id)&&hasGear(u,"秘法4"))useGear(u,"秘法4");u.branchCd[level]=n.cd!;
 if(offensive){u.hit=true;u.exposed=forest(s,u.pos);}
 for(const side of [1,2])if(seenBy(s,u,side))report(s,side,{kind:"skill",actor:u.id,from:u.pos,to:u.pos,push:false,...(u.id===11&&n.route===0&&level===8&&(side===u.side||alive(s).some(v=>v.side===side&&cellSight(s,v,k)&&sightLine(s,v,k)))?{skyfireCell:k}:{}),skillLevel:level,skillRoute:n.route});
 if(u.id===9){
  if(n.route===0)for(const a of allies(s,u,2))ward(a,"mirror",14,2,false,true);
  else{if(level===8)stripShield(t!,6);strike(s,u,t!,level===8?1.8:hasNode(u,1,6)?1.5:1.4,"skill");if(level===4&&t!.hp)t!.magicBreak=hasNode(u,1,6)?2:1;respond(s,u,t!);}
 }else if(u.id===10){
  const foe=t!,isolated=!alive(s).some(a=>a.id!==8&&a!==foe&&a.side===foe.side&&distance(a.pos,foe.pos)===1);
  const mult=n.route===0?(level===4?(isolated?1.75:1.4):(isolated?2.2:1.9)):(level===4?1.2:1.7);
  strike(s,u,foe,mult,"skill",{flat:n.route===0&&level===4&&hasNode(u,0,6)?2:0});
  if(n.route===1&&foe.hp){foe.wound=Math.max(foe.wound,level===8?.5:.35);foe.woundTurns=2;if(level===4&&hasNode(u,1,6))slow(foe,"wound",1,1);}
  respond(s,u,foe);
 }else if(u.id===11){
  if(n.route===0){
   u.branchCd[6]=u.branchCd[8]=n.cd!;
   const snap={hp:u.hp,attack:attackStat(u,true)};
   for(const foe of alive(s).filter(a=>a.id!==8&&!a.protection&&!tile(s,a.pos).spawn&&fieldCells.includes(a.pos)).sort((a,b)=>a.id-b.id)){
    if(!u.hp)break;strike(s,u,foe,level===8?1.45:1,"skill",{snapshot:snap});if(level===8&&foe.hp){foe.burn=2;foe.burnDamage=3;}
   }
  }else{u.branchCd[4]=u.branchCd[8]=n.cd!;s.zones.push({owner:u.id,side:u.side,kind:"fire",pos:n.target==="line"?unpackTargets(k)[0]:k,radius:1,cells:fieldCells,turns:2,value:level===8?6:4,granted:[],slow:hasNode(u,1,6)});}
 }else if(u.id===12){
  if(n.route===0){if(level===6)structure!.hp=Math.min(structure!.maxHP!,structure!.hp!+10);else u.cd=n.cd!;}
  else if(shootWall){const old=structure!.hp!;structure!.hp=Math.max(0,old-damage(attackStat(u,false),u.hp,unitStats(u).hp,5,0,2,0,1.3*(hasNode(u,1,6)?1.5:1)));for(const side of [1,2])report(s,side,{kind:"wall",to:k,amount:old-structure!.hp,lethal:!structure!.hp});}
  else{strike(s,u,t!,level===8?1.6:1.3,"skill",{flat:level===4?2:0});if(level===8&&t!.hp&&u.hp){displace(s,u,t!,false,1);wolf(s);}respond(s,u,t!);}
 }
}
function castBranch(s:State,u:Unit,k:number,level:number){
 if(u.id>=9)return newBranch(s,u,k,level);
 const n=activeBranch(u,level);
 if(!n||u.branchCd[level]||u.ap<skillCost(u,n.ap!,isSpell(u.id))||u.under&&n.target!=="burrow")throw Error("路线技能未解锁或冷却");
 const offensive=attacks(n),target=(at(s,k)),fail=()=>{throw Error("路线技能目标无效")};
 const legalEnemy=(t:Unit|undefined,origin=u.pos,range=n.range??1)=>!!t&&t.id!==8&&t.side!==u.side&&!u.protection&&!t.protection&&!tile(s,t.pos).spawn&&(!u.taunt||t.id===0)&&distance(origin,t.pos)<=range&&visible(s,u.side,t)&&!ray(origin,t.pos).some(z=>blockedRay(s,z)||at(s,z)?.side===t.side);
 if(offensive&&(u.hit||u.protection||tile(s,u.pos).spawn||u.skip===s.round))return fail();
 if(u.root&&(u.id===0||u.id===3&&n.route===1||n.target==="burrow"))return fail();
 if(n.target==="self"&&k!==u.pos)return fail();
 if(n.target==="area"&&(!onBoard(s.mapId,k)||!tile(s,k)||distance(u.pos,k)>n.range!||tile(s,u.pos).spawn))return fail();
 if(n.target==="ball"){const [center,axis]=unpackTargets(k);if(!Number.isInteger(k)||k<0||!tile(s,center)||axis>2||distance(u.pos,center)>n.range!||!ballCells(s.mapId,center,axis).length||tile(s,u.pos).spawn)return fail();}
 if(u.id===3&&n.route===1&&(s.zones.some(z=>z.owner===u.id&&z.kind==="ball")||u.branchCd[4]||u.branchCd[8]))return fail();
 if(n.target==="ally"&&(!target||target.side!==u.side||target.id===8||distance(u.pos,k)>n.range!||ray(u.pos,k).some(z=>blockedRay(s,z))))return fail();
 if(n.target==="enemy"&&!legalEnemy(target))return fail();
 if(n.target==="double"||n.target==="burrow"){
  if(!Number.isInteger(k)||k<0||k>=65536)return fail();
  const [first,second]=unpackTargets(k),t=at(s,second);
  if(!tile(s,first)||!tile(s,second)||!t)return fail();
  if(n.target==="double"&&(!legalEnemy(at(s,first))||!legalEnemy(t)))return fail();
  if(n.target==="burrow"&&(!u.under||u.root||u.exited||!empty(s,first)||!s.holes.some(h=>h.done&&distance(h.pos,first)===1)||!legalEnemy(t,first,1)))return fail();
 }
 if(u.id===2&&level===4&&u.build.route===0&&u.moved)return fail();
 if(u.id===5&&level===8&&n.route===1&&u.hp<=1)return fail();
 if(offensive){u.hit=true;u.exposed=forest(s,u.pos);}
 spend(s,u,("branch"+level) as ActionKind,skillCost(u,n.ap!,isSpell(u.id)));if(isSpell(u.id)&&hasGear(u,"秘法4"))useGear(u,"秘法4");u.branchCd[level]=n.cd!;if(u.id===3&&n.route===1){u.branchCd[4]=n.cd!;u.branchCd[8]=n.cd!;}
 const snapshot={hp:u.hp,attack:attackStat(u,[1,3,7,11].includes(u.id))};
 // A skill announcement never reveals a hidden target coordinate.
 for(const side of [1,2])if(seenBy(s,u,side))report(s,side,{kind:"skill",actor:u.id,from:u.pos,to:u.pos,push:false,skillLevel:level,skillRoute:n.route});
 const area=(center:number,r:number)=>alive(s).filter(t=>t.side!==u.side&&t.id!==8&&!t.protection&&!tile(s,t.pos).spawn&&distance(center,t.pos)<=r&&(!u.taunt||t.id===0)).sort((a,b)=>a.id-b.id);
 const field=(kind:Zone["kind"],pos:number,radius:number,value=0)=>{s.zones=s.zones.filter(z=>z.owner!==u.id||z.kind!==kind);s.zones.push({owner:u.id,side:u.side,kind,pos,radius,turns:2,value,granted:[]});};
 if(u.id===0){
  const t=target!;
  strike(s,u,t,level===8?1.8:1.3,"skill",{flat:level===4&&hasNode(u,1,6)?2:0});
  if(t.hp&&u.hp){if(level===4)t.weak=Math.max(t.weak,1);const collision=displace(s,u,t,true,level===8?2:1);if(level===8&&collision&&t.hp){strike(s,u,t,.5,"skill",{snapshot});if(t.hp)labApplyControl(s,t,"stun",1);}wolf(s);}
  respond(s,u,t);
 }else if(u.id===1&&level===8){
  ward(u,"bone",Math.floor(unitStats(u).hp*.2),1,true);const w=s.units[8];
  if(w.pos>=0&&w.hp){ward(w,"bone",Math.floor(unitStats(w).hp*.2),1,true);w.guardedWolf=true;}
 }else if(u.id===8){recover(s,u,unitStats(u).hp*.5);u.wolfFragile=!hasNode(u,1,6);
 }else if(u.id===2){
  if(n.target==="self")u.moves+=2;
  else if(n.target==="double"){const [a,b]=unpackTargets(k),one=at(s,a)!,two=at(s,b)!;strike(s,u,one,.75,"skill",{snapshot});if(two.hp&&u.hp)strike(s,u,two,.75,"skill",{snapshot});if(u.hp){respond(s,u,one);if(two!==one&&u.hp)respond(s,u,two);if(u.hp)u.moves++;}}
  else{const t=target!;strike(s,u,t,level===4?1.5:t.hp<unitStats(t).hp/2?2.3:2,"skill");if(t.hp){if(level===4&&hasNode(u,0,6))t.weak=Math.max(t.weak,2);if(level===8)t.healCut=2;}respond(s,u,t);}
 }else if(u.id===3){
  if(n.route===1){
   const [center,axis]=level===4?unpackTargets(k):[k,0];
   s.zones.push({owner:u.id,side:u.side,kind:"ball",pos:center,radius:2,turns:1,value:hasNode(u,1,6)?1.8:1.5,granted:[],cells:level===4?ballCells(s.mapId,center,axis):mapDef(s.mapId).tiles.flatMap((_,p)=>distance(center,p)<=2?[p]:[]),collapse:level===8});refreshMove(s,u);
  }else if(level===6)field("gravity",u.pos,2);
  else if(level===8)for(const t of area(k,1))labApplyControl(s,t,"root",1);
 }else if(u.id===4){
  if(n.target==="burrow"){
   const [exit,foe]=unpackTargets(k),t=at(s,foe)!;const from=u.pos,was=seenSides(s,u);u.pos=exit;u.under=0;u.exited=true;u.hunt=hasNode(u,0,6);moveReport(s,u,from,was);trapEntry(s,u);
   if(u.hp){zoneStep(s,u);strike(s,u,t,level===4?1.5:t.hp<unitStats(t).hp/2?2.5:2,"skill");respond(s,u,t);
    if(level===8&&!t.hp&&u.hp){const h=s.holes.find(h=>h.done&&distance(h.pos,u.pos)===1);if(h){const from=u.pos,was=seenSides(s,u);u.pos=h.pos;u.under=2;u.entered=true;moveReport(s,u,from,was);}}}
  }else{
   const r=level===8||hasNode(u,1,6)?2:1;
   for(const t of area(u.pos,r)){if(!u.hp)break;if(!t.hp||t.pos<0)continue;strike(s,u,t,level===8?1.8:1,"skill",{snapshot});if(t.hp&&(level===8||hasNode(u,1,6)))slow(t,"earth",level===8?2:1,1);}
   if(level===8&&u.hp){for(const f of s.objects.filter(f=>f.kind==="wall"&&f.hp&&distance(u.pos,f.pos)<=r)){const old=f.hp!;f.hp=Math.max(0,old-damage(snapshot.attack,snapshot.hp,unitStats(u).hp,5,0,0,0,2));for(const side of [1,2])report(s,side,{kind:"wall",to:f.pos,amount:old-f.hp,lethal:!f.hp});}}
  }
 }else if(u.id===5){
  if(n.target==="self"){if(level===4)recover(s,u,Math.floor(unitStats(u).hp*.2));else{u.hp-=Math.max(1,Math.floor(u.hp*.2));u.shield=Math.max(u.shield,Math.floor(unitStats(u).hp*.2));u.shieldTurns=2;}}
  else{const t=target!;strike(s,u,t,level===4?1.5:t.hp<unitStats(t).hp/2?2.5:2,"skill");if(level===4&&t.hp)t.bleed=2;if(level===8&&!t.hp)u.ap=Math.min(unitStats(u).ap,u.ap+2);respond(s,u,t);}
 }else if(u.id===6){
  const m=unitStats(u).matk;
  if(n.route===0){for(const t of allies(s,u,2)){recover(s,t,m*1.8,u);t.slows=[];t.extraMoveAP=0;}}
  else if(level===4)ward(u,"thorn",Math.floor(m*1.5),2);
  else{field("wood",u.pos,2,Math.floor(m));for(const t of allies(s,u,2))zoneStep(s,t);}
 }else if(u.id===7){
  const m=unitStats(u).matk;
  if(n.route===0){
   if(level===4)slow(target!,"cold",2,2);
   else if(level===6)field("ice",k,1);
   else for(const t of area(k,2)){if(!u.hp)break;if(!t.hp||t.pos<0)continue;const cold=t.slows.some(x=>x.source==="cold");strike(s,u,t,1.2,"skill",{snapshot});if(t.hp){slow(t,"tide",2,1);if(cold)t.extraMoveAP=2;}}
  }else if(level===4)ward(target!,"water",Math.floor(m*1.5),2);
  else for(const t of allies(s,u,2)){recover(s,t,m*1.6,u);ward(t,"water",Math.floor(m*.8),1);}
 }else return fail();
}
function burrow(s: State, u: Unit, k: number, action: string) {
  const from=u.pos,was=seenSides(s,u);
  const h = s.holes.find((x) => x.pos === k);
  if (u.id !== 4 || u.ap < 1 || u.taunt||u.root) throw Error("不可使用洞口");
  if (
    action === "exitHole" &&
    u.under &&
    !u.exited &&
    empty(s, k) &&
    s.holes.some((x) => x.done && distance(x.pos, k) === 1)
  ) {
    u.pos = k;
    u.under = 0;
    u.exited = true;u.hunt=hasNode(u,0,6);
  } else if (!u.under && h && distance(h.pos, u.pos) === 1) {
    if (action === "removeHole") s.holes = s.holes.filter((x) => x !== h);
    else if (action === "enterHole" && h.done && !u.entered) {
      u.under = 2;
      u.entered = true;
      u.pos = k;
    } else throw Error("洞口未完工");
  } else throw Error("洞口不可用");
  spend(s,u,"burrow",1);
  moveReport(s,u,from,was);
  if(action==="exitHole"){trapEntry(s,u);if(u.hp)zoneStep(s,u);}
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
    mapId:s.mapId,mode:s.mode,
    objects:s.objects.filter(f=>f.owner===undefined||s.units[f.owner]?.side===side||sight.includes(f.pos)||scan.includes(f.pos)),
    zones:s.zones.flatMap(z=>{const cells=mapDef(s.mapId).tiles.map((_,k)=>k).filter(k=>inZone(z,k)&&(z.side===side||sight.includes(k)||scan.includes(k)));return cells.length?[{kind:z.kind,cells,side:z.side,turns:z.turns}]:[]}),
    holes,
    holeSide:holes.length?s.units[4].side:null,
    scan,
    side,
    bench,
    round: s.round,
    score: s.score,
    version: s.version,
    winner: s.winner,
    report:finishedReport(s),
    actor: actor && units.includes(actor) ? actor.id : null,
    turn: actor?.side,
    initiative:s.order.filter(id=>units.includes(s.units[id])),
    events:s.history[side-1].filter(e=>e.revision<=s.version).slice(-64),
  };
}
export function play(original: State, side: number, action: string, k: number, explicitPath?:unknown) {
  const s = upgrade(structuredClone(original)),
    u = s.units[s.order[0]];
  if (s.winner || !u || u.side !== side) throw Error("尚未轮到你");
  if(action==="guard")throw Error("主动防御已取消");
  const fxBefore=s.units.map(t=>({visible:seenSides(s,t),shield:totalShield(t),root:t.root,stun:t.stun,taunt:t.taunt,slow:Math.max(t.slow,strongestSlow(t))}));
  const cell = Number.isInteger(k)&&onBoard(s.mapId,k) ? tile(s,k) : null;
  if (u.under && action !== "exitHole" && action !== "end" && !/^branch[48]$/.test(action))
    throw Error("请先出洞");
  if(action.startsWith("gear")){
    const g=gearActions(u,unitStats(u).hp).find(g=>g.action===action);
    if(!g?.enabled)throw Error("装备不可用");
    spend(s,u,"gear",2);
    if(action==="gearMedkit"){useGear(u,"药包");recover(s,u,8);}
    else if(action==="gearShield"){useGear(u,"屏障");ward(u,"gearBarrier",8,9999);}
    else {useGear(u,"净化");const key=action.split(":")[1];if(key==="slows")u.slows.shift();else if(["bleed","weak","healCut","slow","mark"].includes(key))u[key as "bleed"|"weak"|"healCut"|"slow"|"mark"]=0;}
  }
  else if(action==="interact")interact(s,u,k);
  else if (/^branch[468]$/.test(action)) castBranch(s,u,k,Number(action.slice(-1)));
  else if (action === "skill" || action === "push") cast(s, u, k, action === "push");
  else if (["enterHole", "exitHole", "removeHole"].includes(action))
    burrow(s, u, k, action);
  else if (action === "move") {
    if(!cell||u.pos===k)throw Error("无效移动目标");
    const path=explicitPath!==undefined?validateMovePath(view(s,side),explicitPath)?.path:distance(u.pos,k)===1?[k]:movementRoutes(view(s,side)).get(k)?.path;
    if(explicitPath!==undefined&&path?.at(-1)!==k)throw Error("自选路线无效");
    if(!path?.length)throw Error("目的地超出可移动范围");
    let progressed=false;
    for(const next of path){
      const dest=tile(s,next),uphill=dest.terrain==="山地"&&tile(s,u.pos).terrain!=="山地";
      const moveAP=stepCost(u,dest.ap??0,uphill,s.round,u.extraMoveAP);
      if(!dest.ap||wallAt(s,next)||u.moves<=0||u.root||u.gearAim||u.ap<moveAP||distance(u.pos,next)!==1||at(s,next)||s.holes.some(h=>h.pos===next)||dest.spawn&&dest.spawn!==home(side)||u.taunt&&distance(next,s.units[0].pos)>=distance(u.pos,s.units[0].pos)){
        if(!progressed)throw Error("移动路线不可通行");
        break;
      }
      const foes=alive(s).filter(e=>(s.labProfile!=="soulCommand"||e.id!==8)&&melee(e)&&e.op!==s.round&&distance(e.pos,next)>1&&canHit(s,e,u));
      if(s.labProfile==="markRetreat"&&u.id===2&&foes.length&&u.gearUsed.studyRetreatRound===s.round){u.gearUsed.studyRetreatRound=-1;foes.length=0;}
      for(const e of foes)e.op=s.round;
      for(const e of foes)if(u.hp)strike(s,e,u,rules.opportunity.percent/100,"opportunity");
      progressed=true;
      if(!u.hp)break;
      const from=u.pos,was=seenSides(s,u);
      spend(s,u,"move",moveAP);u.extraMoveAP=0;
      if(!u.gearFree&&uphill&&hasGear(u,"上坡")&&unused(u,"上坡",s.round))useGear(u,"上坡",s.round);
      u.gearEscape=false;u.gearFree=false;u.moves--;u.moved=true;u.movedCount++;u.pos=next;
      moveReport(s,u,from,was);trapEntry(s,u);if(u.hp)zoneStep(s,u);wolf(s);
      if(s.labProfile==="iceGear"&&u.hp&&u.pos===next&&labIceCells.includes(next)){
        const q=2*cells[next].q-cells[from].q,r=2*cells[next].r-cells[from].r;
        const dest= cells.findIndex(t=>t.q===q&&t.r===r);
        if(dest>=0&&onBoard(s.mapId,dest)&&empty(s,dest)){
          if(hasGear(u,"冰滑")&&unused(u,"studyIceRound",s.round)){useGear(u,"studyIceRound",s.round);}
          else{const seen=seenSides(s,u);u.pos=dest;u.gearUsed.studySlides=(u.gearUsed.studySlides??0)+1;moveReport(s,u,next,seen);trapEntry(s,u);if(u.hp)zoneStep(s,u);wolf(s);break;}
        }
      }
      if(!u.hp||u.pos<0||u.ap===0||u.moves===0)break;
    }
    if(progressed&&u.hp&&u.pos!==k)report(s,side,{kind:"moveStop",actor:u.id,to:u.pos});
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
      if(u.protection||distance(u.pos,k)>aimRange(u,unitStats(u).rng)||ray(u.pos,k).some(z=>blockedRay(s,z)||at(s,z)?.side===3-side))throw Error("不能攻击石墙");
      const f=getFeature(s,k)!,a=unitStats(u),old=f.hp!;
      f.hp=Math.max(0,old-damage([1,3,7,11].includes(u.id)?a.matk:a.atk*(u.rage?1.2:1),u.hp,a.hp,5));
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
        distance(u.pos, k) > aimRange(u,unitStats(u).rng) ||
        !view(s, side).holes.includes(hole) ||
        ray(u.pos, k).some(
          (z) => blockedRay(s,z) || at(s, z)?.side === s.units[4].side,
        )
      )
        throw Error("不能攻击洞口");
      const a = unitStats(u),oldHp=hole.hp;
      hole.hp -= damage(
        [1, 3, 7, 11].includes(u.id) ? a.matk : a.atk * (u.rage ? 1.2 : 1),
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
      if (!t || !canHit(s, u, t,aimRange(u,unitStats(u).rng))) throw Error("目标不可攻击");
      if(s.labProfile==="markRetreat"&&u.id===2&&t.mark>0)u.gearUsed.studyRetreatRound=s.round;
      strike(s, u, t, 1);
      if(u.id===2&&t.id!==8&&hasNode(u,1,6)&&u.hp)u.moves++;
      if(u.id===6&&t.id!==8&&hasNode(u,0,4))leafHeal(s,u,false);
      respond(s, u, t);
    }
    if(u.hp&&hasGear(u,"瞄准")&&!u.gearAim&&!u.moved&&unitStats(u).rng>=2){u.gearAim=true;}
    if(u.hp&&hasGear(u,"游侠4")&&unused(u,"游侠4")){useGear(u,"游侠4");u.gearFree=true;}
    spend(s,u,"attack",2);
    u.hit = true;
    u.exposed = u.pos >= 0 && forest(s,u.pos);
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
    spend(s,u,"swap",3);
    wolf(s);
  } else if (action === "end") {
    tacticalUnused(s.metrics.tactical!,u,u.ap);u.ap = 0;
  } else throw Error("无效行动");
  for(const t of s.units){
    if(t.pos<0||!t.hp||t.under)continue;
    const old=fxBefore[t.id],gain=totalShield(t)-old.shield;
    const status=t.stun>old.stun?"眩晕":t.root>old.root?"禁锢":t.taunt&&!old.taunt?"嘲讽":Math.max(t.slow,strongestSlow(t))>old.slow?"减速":undefined;
    for(const seat of [1,2])if(old.visible[seat-1]&&seenBy(s,t,seat)){
      if(gain>0)report(s,seat,{kind:"shield",target:t.id,to:t.pos,amount:gain});
      if(status)report(s,seat,{kind:"control",target:t.id,to:t.pos,status});
    }
  }
  if ((!u.ap&&!(u.gearFree&&u.moves>0&&!u.gearAim&&!u.root&&action!=="end")) || u.pos < 0) {
    if (u.under === 1) eject(s, u.pos);
    else if (u.under === 2) u.under = 1;
    tickEnd(u);
    u.taunt = false;u.tauntWeak=false;u.tauntVulnerable=false;
    for (const key of ["slow", "rage", "mark","weak","healCut"] as const) if (u[key]) u[key]--;
    u.protection = false;
    u.ap = 0;
    advance(s);
  }
  metricAct(s.metrics,u);tacticalAction(s.metrics.tactical!,u,action);
  s.version++;
  return s;
}

