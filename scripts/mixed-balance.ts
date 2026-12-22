import {fresh,roster,unitStats,view,play} from "../src/hex.js";
import {plan} from "../src/tacticsAI.js";
import {defaultBuild,cap,validBuild,type HeroBuild} from "../src/growth.js";
import {isMagic,validLoadout,gearSummary,type Loadout} from "../src/equipment.js";
import {mapChoices,mapDef,type MapId} from "../src/mapFeatures.js";
import {writeFileSync} from "node:fs";
// Separate role-replacement pairs; two mixed contexts per pair. No duplicate heroes.
// [candidate, incumbent], then two teammate/opponent sets.
const cases=[
 {candidate:9,incumbent:0,contexts:[{allies:[2,7],foes:[3,6,10]},{allies:[11,5],foes:[4,2,12]}]},
 {candidate:10,incumbent:5,contexts:[{allies:[0,11],foes:[7,2,9]},{allies:[9,6],foes:[1,4,12]}]},
 {candidate:11,incumbent:3,contexts:[{allies:[0,10],foes:[5,7,12]},{allies:[9,2],foes:[1,4,6]}]},
 {candidate:12,incumbent:2,contexts:[{allies:[9,5],foes:[3,7,10]},{allies:[0,11],foes:[1,4,6]}]},
];
const item=(name:string)=>({name,unlocked:0,level:0});
const equipment:Loadout={items:{武器:item("铁锋"),头盔:item("斥候帽"),胸甲:item("生命战甲"),鞋:item("疾风之靴"),戒指:item("赤玉戒"),饰品:item("生命护符")}};
let rng=1;Math.random=()=>{rng=(1664525*rng+1013904223)>>>0;return rng/4294967296;};
function build(id:number,route:0|1):HeroBuild{
 const b:HeroBuild={...defaultBuild(id),level:8,route,equipment};
 const attack=isMagic(id)?"matk":"atk";b.points.hp=Math.min(4,cap(id,"hp"));b.points[attack]=Math.min(7-b.points.hp,cap(id,attack));
 let remaining=7-b.points.hp-b.points[attack];
 for(const k of ["def","mdef"] as const){const n=Math.min(remaining,cap(id,k));b.points[k]+=n;remaining-=n;}
 if(remaining||!validBuild(id,b)||!validLoadout(id,equipment))throw Error("bad build "+id);
 return b;
}
function match(focal:number,slot:number[],foes:number[],side:1|2,map:MapId,route:0|1,seed:number){
 rng=seed;const team=[focal,...slot],ordered=side===1?[team,foes]:[foes,team];if(new Set(ordered.flat()).size!==6)throw Error("duplicate heroes");
 const make=(arr:number[])=>({starters:arr,bench:[],builds:Object.fromEntries(arr.map(id=>[id,build(id,route)]))});
 let s=fresh(map,[make(ordered[0]),make(ordered[1])]),steps=0;
 const actions:Record<string,number>={};let zoneTurns=0,turns=0;
 while(!s.winner&&steps<420){
  const id=s.order[0],side=s.units[id].side;
  let n:typeof s|undefined,action="end";
  // Same fog-filtered policy and authoritative validator as tacticalStep; retain chosen action for audit.
  for(const c of plan(view(s,side),"objective")){try{n=play(s,side,c.action,c.k);action=c.action;break;}catch{}}
  if(!n)n=play(s,side,"end",0);
  if(n.version!==s.version+1)throw Error("stalled");
  if(id===focal){actions[action]=(actions[action]??0)+1;if(n.order[0]!==focal||action==="end"){turns++;if(n.units[id].pos>=0&&mapDef(map).tiles[n.units[id].pos]?.zone)zoneTurns++;}}
  s=n;steps++;
  for(const u of s.units)if(!Number.isFinite(u.hp)||u.hp<0||u.hp>unitStats(u).hp||u.ap<0||u.ap>(u.id===8?4:10))throw Error("bad unit "+u.id);
 }
 return {focal,team,foes,side,map,route,seed,winner:s.winner,outcome:s.winner===side?"win":s.winner?"loss":"limit",score:[s.score[side-1],s.score[2-side]],steps,round:s.round,focalDeaths:s.units[focal].deaths,teamDeaths:team.reduce((v,id)=>v+s.units[id].deaths,0),foeDeaths:foes.reduce((v,id)=>v+s.units[id].deaths,0),actions,zoneTurns,turns};
}
const index=Number(process.argv[2]),c=cases[index];if(!c)throw Error("case index");
const results=[];
for(const [mi,map] of mapChoices.entries())for(const route of [0,1] as const)for(const side of [1,2] as const){
 const context=c.contexts[mi%2],seed=31001+index*1000+mi*101+route*71;
 const old=match(c.incumbent,context.allies,context.foes,side,map,route,seed);
 const candidate=match(c.candidate,context.allies,context.foes,side,map,route,seed);
 results.push({old,candidate});
 writeFileSync("/tmp/mixed-balance-"+index+".json",JSON.stringify({candidate:roster[c.candidate].name,incumbent:roster[c.incumbent].name,equipmentScore:gearSummary(c.candidate,equipment).score,contexts:c.contexts,results},null,2));console.error(index+" "+results.length+"/16");
}
