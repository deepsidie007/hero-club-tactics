// Candidate AI: every decision uses one fog-filtered snapshot and the authoritative play validator.
// No hidden positions, future RNG, HP changes, or simulated action outcomes are consulted.
import {movementRoutes,projectedMove} from "./movement.js";
import {distance,ray,view,play,unitStats as readStats,unitLevel,lineCells,ballCells} from "./hex.js";
import {mapDef,getFeature,wallAt} from "./mapFeatures.js";
import {attackHint,branchHint,skillHint,moveHint,damageHint,interactHint,type BattleView} from "./battleMapMath.js";
import {activeBranch,attacks,packTargets} from "./growth.js";
import {aimRange,gearActions,isMagic,stepCost} from "./equipment.js";
type Battle=Parameters<typeof play>[0];
type Unit=BattleView["units"][number];
export type Policy="objective"|"pursuit";
type Choice={action:string;k:number;score:number};
let statsCache=new WeakMap<Unit,ReturnType<typeof readStats>>();
function unitStats(u:Unit){let x=statsCache.get(u);if(!x){x=readStats(u);statsCache.set(u,x);}return x;}
const near=(a:number,b:number)=>distance(a,b);
const fraction=(u:Unit)=>u.hp/unitStats(u).hp;
const valid=(v:BattleView,u:Unit,k:number)=>!!mapDef(v.mapId).tiles[k]&&mapDef(v.mapId).tiles[k].ap&&!wallAt(v,k)&&!v.holes.some(h=>h.pos===k)&&!v.units.some(x=>x.pos===k&&!x.under&&x.id!==u.id)&&(!mapDef(v.mapId).tiles[k].spawn||mapDef(v.mapId).tiles[k].spawn===(u.side===1?"blue":"red"));
const rayCache=new Map<number,number[]>();
function canSeeLine(v:BattleView,from:number,t:Unit){const tiles=mapDef(v.mapId).tiles;const key=from*256+t.pos;let path=rayCache.get(key);if(!path){path=ray(from,t.pos);rayCache.set(key,path);}return !path.some(k=>!tiles[k]||tiles[k].terrain==="山地"||wallAt(v,k)||v.units.some(x=>!x.under&&x.side===t.side&&x.pos===k));}
const allNeighbors=new Map<string,number[][]>();
function adjacency(v:BattleView){if(!allNeighbors.has(v.mapId)){const cells=mapDef(v.mapId).tiles;allNeighbors.set(v.mapId,cells.map((_,i)=>cells.flatMap((_,j)=>near(i,j)===1?[j]:[])));}return allNeighbors.get(v.mapId)!;}
function targetWeight(v:BattleView,a:Unit,t:Unit,policy:Policy){
 const allies=v.units.filter(x=>x.side===a.side&&x.id!==a.id&&!x.under);
 const support=[1,6,7,9].includes(t.id)?1.8:0;
 const focus=allies.filter(x=>near(x.pos,t.pos)<=unitStats(x).rng&&!x.protection).length;
 const isolated=a.id===10&&!v.units.some(x=>x.side===t.side&&x.id!==t.id&&x.id!==8&&near(x.pos,t.pos)===1)?3:0;
 const antiHeal=a.id===10&&a.build?.route===1&&([6,7].includes(t.id)||t.hot||v.units.some(x=>x.side===t.side&&[6,7].includes(x.id)&&near(x.pos,t.pos)<=3))?4:0;
 return (1-fraction(t))*9+support+focus*1.5+isolated+antiHeal+(policy==="objective"&&mapDef(v.mapId).tiles[t.pos].zone?2:0)-(t.id===8?5:0);
}
function safety(v:BattleView,a:Unit,p:number,foes:Unit[]){
 const tile=mapDef(v.mapId).tiles[p];
 const danger=foes.reduce((sum,t)=>sum+(near(t.pos,p)<=unitStats(t).rng&&canSeeLine(v,t.pos,{...a,pos:p})?(unitStats(t).rng===1?2.7:1.8):0),0);
 const fire=v.zones.some(z=>z.kind==="fire"&&z.cells.includes(p))?3:0;
 return danger+fire+(getFeature(v,p)?.kind==="trap"?5:0)-(tile.terrain==="山地"?1:0);
}
function positionValue(v:BattleView,a:Unit,p:number,foes:Unit[],policy:Policy){
 const tiles=mapDef(v.mapId).tiles, h=unitStats(a), friends=v.units.filter(x=>x.side===a.side&&x.id!==a.id&&!x.under&&x.id!==8);
 // Duels have no altar: use the centre only as an exploration target, not a scoring zone.
 const goals=tiles.flatMap((t,i)=>t.zone?[i]:[]);
 const openGoals=goals.filter(i=>i===p||!friends.some(f=>f.pos===i));
 const zoneDist=goals.length?Math.min(...(openGoals.length?openGoals:goals).map(i=>near(p,i))):near(p,tiles.findIndex(t=>t.q===0&&t.r===0));
 const alliedZone=friends.filter(f=>!f.protection&&tiles[f.pos].zone).length;
 const enemyZone=foes.filter(f=>f.id!==8&&tiles[f.pos].zone).length;
 const pressure=policy==="objective"&&goals.length>0;
 const needZone=alliedZone<=enemyZone;
 let val=pressure?(tiles[p].zone?(needZone?16:9):-zoneDist*(needZone?3.3:2.2)):0;
 if(a.id===8)val=tiles[p].zone?0:-zoneDist*.35;
 if(!foes.length){
  if(pressure&&a.id!==8)return val-safety(v,a,p,foes);
  // Sweep towards a visible-map exploration destination, including when the centre is occupied.
  const unseen=tiles.flatMap((t,i)=>t.ap&&!t.spawn&&!v.units.some(x=>x.pos===i)&&near(a.pos,i)<=unitStats(a).vis+3&&near(a.pos,i)>unitStats(a).vis?[i]:[]);
  const target=unseen.sort((x,y)=>near(x,goals[0]??tiles.findIndex(t=>t.q===0&&t.r===0))-near(y,goals[0]??tiles.findIndex(t=>t.q===0&&t.r===0))||x-y)[0];
  return (target===undefined?-zoneDist*2.2:-near(p,target)*2.5)-safety(v,a,p,foes);
 }
 const reachable=foes.map(t=>{const d=near(p,t.pos),line=canSeeLine(v,p,t),rng=aimRange(a,h.rng);return {t,d,line,score:targetWeight(v,a,t,policy)};});
 const best=Math.max(...reachable.map(({d,line,score})=>d<=aimRange(a,h.rng)&&line?14+score*.5:-(Math.max(0,d-aimRange(a,h.rng))*3.1+(!line?5:0))+score*.3));
 val+=best;
 if(h.rng>1){const melee=foes.filter(t=>unitStats(t).rng===1);if(melee.some(t=>near(p,t.pos)===1))val-=4;}
 if([0,9].includes(a.id)&&friends.some(t=>near(p,t.pos)<=1))val+=1.2;
 if([6,7].includes(a.id)&&friends.some(t=>fraction(t)<.7&&near(p,t.pos)<=2))val+=1.7;
 return val-safety(v,a,p,foes)*(fraction(a)<.35?1.35:.55);
}
function walk(v:BattleView,a:Unit,foes:Unit[],policy:Policy):Choice[]{
 const tiles=mapDef(v.mapId).tiles,adj=adjacency(v),current=positionValue(v,a,a.pos,foes,policy),out:Choice[]=[];
 if(a.root||a.under||a.gearAim||a.moves<=0)return out;
 const cache=new Map<number,number>();const valueAt=(p:number)=>{let n=cache.get(p);if(n===undefined){n=positionValue(v,a,p,foes,policy);cache.set(p,n);}return n;};
 // Rank full legal routes, retaining the former one-step exploration fallback.
 for(const [p,r] of movementRoutes(v)){
  if(r.steps<2)continue;
  const projected=projectedMove(v,r);
  const canAttack=!!projected&&foes.some(t=>attackHint(projected,t.pos));
  let from=a.pos,risk=0;const opportunity=new Set<number>();
  for(const k of r.path){for(const t of foes)if(unitStats(t).rng===1&&t.op!==v.round&&near(t.pos,from)===1&&near(t.pos,k)>1)opportunity.add(t.id);from=k;}
  risk=r.hazards*6+opportunity.size*2.5;
  const score=valueAt(p)-current-r.ap*.55-r.steps*.28+r.steps*.48+(canAttack?3:0)-risk;
  if(a.hit&&policy==="objective"&&tiles[a.pos].zone&&!tiles[p].zone)continue;
  if(score>.15)out.push({action:"move",k:p,score:9+score});
 }
 // Multi-source bounded paths: evaluate actual reachable positions, then the best next step.
 // If no immediate improvement, Dijkstra-like exploration to a useful position farther away.
 for(const first of adj[a.pos]){
  if(!moveHint(v,first))continue;
  const queue=[{p:first,cost:stepCost(a,tiles[first].ap!,tiles[first].terrain==="山地"&&tiles[a.pos].terrain!=="山地",v.round,a.extraMoveAP),steps:1}];
  const done=new Map<number,number>();let best=-Infinity;
  while(queue.length){
   queue.sort((x,y)=>x.cost-y.cost||x.steps-y.steps);const q=queue.shift()!;
   if(q.steps>5||q.cost>11||q.p===a.pos||(done.get(q.p)??Infinity)<=q.cost)continue;
   done.set(q.p,q.cost);
   const reachable=q.steps<=a.moves&&q.cost<=a.ap;
   const mayAttack=!a.hit&&q.steps<=a.moves&&q.cost<=a.ap-2;
   const targetable=foes.some(t=>near(q.p,t.pos)<=unitStats(a).rng&&canSeeLine(v,q.p,t));
   const value=valueAt(q.p)-q.cost*.55-q.steps*.28+(reachable?0:-1.5)+(mayAttack&&targetable?3:0);
   best=Math.max(best,value);
   if(q.steps===5)continue;
   for(const p of adj[q.p])if(p!==a.pos&&valid(v,a,p)&&!done.has(p))queue.push({p,cost:q.cost+(tiles[p].ap??99)+(getFeature(v,p)?.kind==="trap"?4:0),steps:q.steps+1});
  }
  let score=best-current;
  if(foes.some(t=>unitStats(t).rng===1&&near(t.pos,a.pos)===1&&near(t.pos,first)>1))score-=2.5;
  if(getFeature(v,first)?.kind==="trap")score-=3;
  if(a.hit&&policy==="objective"&&tiles[a.pos].zone&&!tiles[first].zone)score-=8;
  if(score>.15)out.push({action:"move",k:first,score:9+score});
 }
 return out;
}
export function plan(v:BattleView,policy:Policy="objective"):Choice[]{
 statsCache=new WeakMap<Unit,ReturnType<typeof readStats>>();
 const a=v.units.find(u=>u.id===v.actor);if(!a||v.winner)return [];
 const tiles=mapDef(v.mapId).tiles,foes=v.units.filter(u=>u.side!==v.side&&!u.under&&!u.protection&&!tiles[u.pos].spawn);
 const friends=v.units.filter(u=>u.side===v.side&&!u.under&&u.id!==8);
 const kills=foes.filter(u=>u.id!==8),targets=(kills.length?kills:foes).slice().sort((x,y)=>targetWeight(v,a,y,policy)-targetWeight(v,a,x,policy)||x.id-y.id);
 const choices:Choice[]=[];
 const add=(action:string,k:number,score:number)=>{if(Number.isFinite(score))choices.push({action,k,score});};
 if(!a.under){
  for(const target of foes)if(attackHint(v,target.pos)){const d=damageHint(v,target.pos);const avg=d?(d.min+d.max)/2:0;add("attack",target.pos,18+avg*.55+targetWeight(v,a,target,policy)+(avg>=target.hp?15:0));}
  for(const f of v.objects.filter(f=>f.kind==="wall"&&f.hp&&attackHint(v,f.pos)))if(!tiles[a.pos].zone||!foes.length)add("attack",f.pos,4);
  if(interactHint(v,a.pos)){
   const f=getFeature(v,a.pos);
   if(f?.kind==="spring"&&unitStats(a).hp-a.hp>=10)add("interact",a.pos,24);
   if(f?.kind==="portal"&&f.link!==undefined){const delta=positionValue(v,a,f.link,foes,policy)-positionValue(v,a,a.pos,foes,policy);if(delta>3)add("interact",a.pos,11+delta);}
  }
  for(const g of gearActions(a,unitStats(a).hp))if(g.enabled){
   if(g.action==="gearMedkit"&&unitStats(a).hp-a.hp>=8)add(g.action,a.pos,14+(1-fraction(a))*10);
   if(g.action==="gearShield"&&foes.some(t=>near(a.pos,t.pos)<=unitStats(t).rng))add(g.action,a.pos,12);
   if(g.action.startsWith("gearCleanse")&&foes.length)add(g.action,a.pos,13);
  }
  if(!a.cd&&unitLevel(a)>=2&&a.id!==8){
   if(a.id===0){const mask=targets.filter(t=>skillHint(v,t.pos)).slice(0,3).reduce((m,t)=>m|(1<<t.id),0);if(mask)add("skill",mask,11+2*targets.filter(t=>mask&(1<<t.id)).length);}
   if([1,6,11].includes(a.id))for(const t of targets)if(skillHint(v,t.pos))add("skill",t.pos,25+targetWeight(v,a,t,policy));
   if(a.id===2&&!a.moved){
    const k=tiles.flatMap((t,i)=>skillHint(v,i)?[i]:[]).sort((x,y)=>targets.filter(t=>near(t.pos,y)<=1).length-targets.filter(t=>near(t.pos,x)<=1).length||Number(tiles[y].zone)-Number(tiles[x].zone)||near(a.pos,y)-near(a.pos,x)||x-y)[0];
    if(k!==undefined&&(!foes.length||targets.some(t=>near(t.pos,k)<=1&&!t.mark)))add("skill",k,foes.length?20:12);
   }
   if(a.id===3){for(const t of targets)if(skillHint(v,t.pos)&&near(a.pos,t.pos)>1&&policy==="pursuit")add("skill",t.pos,15);
    if(targets.some(t=>near(a.pos,t.pos)===1&&tiles[t.pos].zone)&&tiles[a.pos].zone&&policy==="objective")add("push",a.pos,20);}
   if(a.id===5&&!a.hit&&targets.some(t=>near(a.pos,t.pos)===1)&&skillHint(v,a.pos))add("skill",a.pos,34);
   if(a.id===7)for(const t of friends)if(skillHint(v,t.pos)&&!t.hot&&unitStats(t).hp-t.hp>=10)add("skill",t.pos,18+(1-fraction(t))*14);
   if(a.id===9&&foes.some(t=>isMagic(t.id)))for(const t of friends)if(skillHint(v,t.pos)&&!t.wards.some(w=>w.magicOnly)&&foes.some(e=>isMagic(e.id)&&near(e.pos,t.pos)<=unitStats(e).rng+1))add("skill",t.pos,15+(1-fraction(t))*9);
   if(a.id===10)for(let k=0;k<tiles.length;k++)if(skillHint(v,k)){
    const gain=positionValue(v,a,k,foes,policy)-positionValue(v,a,a.pos,foes,policy);
    if(gain>2)add("skill",k,13+gain+(!a.hit&&targets.some(t=>near(t.pos,k)===1)?5:0));
   }
   // A route-changing barrier should protect a ranged ally rather than barricade its own advance.
   if(a.id===12&&foes.length&&policy==="objective"&&tiles[a.pos].zone)for(let k=0;k<tiles.length;k++)if(skillHint(v,k)&&foes.some(t=>unitStats(t).rng===1&&near(t.pos,k)===1)&&!friends.some(t=>near(t.pos,k)===1&&unitStats(t).rng===1))add("skill",k,10);
  }
 }
 for(const lv of [8,6,4]){
  const n=activeBranch(a,lv);if(!n||a.branchCd[lv])continue;
  const candidate=(k:number,score:number)=>{if(branchHint(v,k,lv))add("branch"+lv,k,score);};
  const offensive=attacks(n);
  if(n.target==="enemy")for(const t of targets)candidate(t.pos,25+lv*.6+targetWeight(v,a,t,policy)-(offensive?0:7));
  if(n.target==="double")for(const t of targets)candidate(packTargets(t.pos,t.pos),27+targetWeight(v,a,t,policy));
  if(n.target==="burrow"&&a.under)for(const t of targets)for(const k of adjacency(v)[t.pos])candidate(packTargets(k,t.pos),28+lv*.5);
  if(n.target==="ally")for(const t of friends)if(fraction(t)<.75)candidate(t.pos,19+(1-fraction(t))*14);
  if(["area","ball","line"].includes(n.target??"")){
   for(const t of targets){
    const options=n.target==="area"?[t.pos]:[0,1,2].map(axis=>packTargets(t.pos,axis));
    for(const k of options){
     const affected=n.target==="line"?lineCells(v.mapId,t.pos,k%256):n.target==="ball"?ballCells(v.mapId,t.pos,k%256):tiles.flatMap((_,i)=>near(i,t.pos)<=(a.id===3&&n.route===1&&lv===8||a.id===7&&lv===8?2:1)?[i]:[]);
     const enemyCount=targets.filter(x=>affected.includes(x.pos)).length;
     const friendlyFire=a.id===11||a.id===3&&n.route===1;
     const alliesHit=friendlyFire?friends.filter(x=>affected.includes(x.pos)).length:0;
     if(a.id===11&&n.route===1){
      // Zone value is sustained occupancy and denial, not immediate AoE damage.
      const zoneCells=affected.filter(k=>tiles[k].zone).length;
      const future=targets.filter(x=>!affected.includes(x.pos)&&affected.some(k=>tiles[k].zone&&near(x.pos,k)<=1)).length;
      if(enemyCount>alliesHit&&(enemyCount+future>=2||zoneCells>=2))candidate(k,16+enemyCount*5+future*2+zoneCells*2-alliesHit*10);
     }else if(enemyCount&&enemyCount>alliesHit)candidate(k,20+lv*.55+enemyCount*7-alliesHit*11);
    }
   }
  }
  if(n.target==="self"){
   const close=targets.filter(t=>near(a.pos,t.pos)<=(n.range??2)).length;
   const wounded=friends.filter(t=>near(a.pos,t.pos)<=2&&fraction(t)<.8);
   const missing=unitStats(a).hp-a.hp;
   if(offensive&&close)candidate(a.pos,22+lv*.65+close*5);
   else if(a.id===2&&!a.hit&&close===0&&targets.length&&a.moves<unitStats(a).mov)candidate(a.pos,13);
   else if(a.id===5&&lv===4&&missing>=15)candidate(a.pos,23+missing*.1);
   else if(a.id===5&&lv===8&&fraction(a)>.55&&close)candidate(a.pos,13);
   else if(a.id===8&&fraction(a)<.65)candidate(a.pos,25);
   else if(a.id===9&&foes.some(t=>isMagic(t.id))&&friends.some(t=>near(a.pos,t.pos)<=2&&!t.wards.some(w=>w.magicOnly)))candidate(a.pos,22);
   else if(a.id===6||a.id===7){if(wounded.length)candidate(a.pos,18+wounded.length*5);}
   else if(a.id===1&&close&&fraction(a)<.8)candidate(a.pos,19);
   else if(a.id===3&&close>1)candidate(a.pos,18);
  }
  if(n.target==="structure")for(const f of v.objects.filter(f=>f.owner===a.id&&f.hp&&(f.maxHP??0)-f.hp>=8))candidate(f.pos,14+foes.filter(t=>near(t.pos,f.pos)<=2).length*2);
  if(n.target==="pairCells"&&a.id===12&&policy==="objective"&&foes.length){
   const candidates=tiles.flatMap((t,k)=>t.ap&&!t.spawn&&!t.zone&&near(a.pos,k)<=2&&!getFeature(v,k)&&!friends.some(x=>near(x.pos,k)<=1&&unitStats(x).rng===1)&&foes.some(x=>unitStats(x).rng===1&&near(x.pos,k)<=2)?[k]:[]);
   for(const x of candidates)for(const y of candidates)if(x<y&&near(x,y)===1){
    const pressure=foes.filter(t=>near(t.pos,x)<=1||near(t.pos,y)<=1).length;
    if(pressure)candidate(packTargets(x,y),13+pressure*4);
   }
  }
 }
 if(!a.under&&!choices.some(c=>c.score>=27&&c.action!=="move"))choices.push(...walk(v,a,foes,policy));
 if(!a.under&&!a.guard&&a.id!==8&&a.ap>=2&&foes.some(t=>near(t.pos,a.pos)<=unitStats(t).rng+unitStats(t).mov))add("guard",0,7);
 add("end",0,0);
 return choices.sort((x,y)=>y.score-x.score||x.action.localeCompare(y.action)||x.k-y.k);
}
export function tacticalStep(s:Battle,policy:Policy=s.mode===1?"pursuit":"objective"){
 if(s.winner)return s;
 const side=s.units[s.order[0]].side;
 const visible=view(s,side);
 const recent=visible.events.filter(e=>e.kind==="score").at(-1)?.round??0;
 const actor=visible.units.find(u=>u.id===visible.actor);
 const tiles=mapDef(visible.mapId).tiles;
 const ours=visible.units.filter(u=>u.side===side&&u.id!==8&&!u.under&&!u.protection&&tiles[u.pos].zone).length;
 const theirs=visible.units.filter(u=>u.side!==side&&u.id!==8&&!u.under&&!u.protection&&tiles[u.pos].zone).length;
 // Break a public scoring drought with reserve/flank pressure, without exposing hidden information.
 const flank=policy==="objective"&&s.mode!==1&&visible.round-recent>=4&&actor&&(!tiles[actor.pos].zone||ours>theirs+1)&&ours>=theirs;
 const choices=plan(visible,flank?"pursuit":policy);
 for(const c of choices)try{return play(s,side,c.action,c.k)}catch{/* fog or validation changed; try next ranked legal action */}
 return play(s,side,"end",0);
}
