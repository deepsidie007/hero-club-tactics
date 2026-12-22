import {fresh,roster,unitStats} from "../src/hex.js";
import {tacticalStep} from "../src/tacticsAI.js";
import {legacyBotStep} from "../src/solo.js";
import {defaultBuild,cap,validBuild,type HeroBuild} from "../src/growth.js";
import {gearSummary,isMagic,validLoadout,type Loadout} from "../src/equipment.js";
import {mapChoices,mapDef,type MapId} from "../src/mapFeatures.js";
import {writeFileSync} from "node:fs";
const ids=[0,1,2,3,4,5,6,7,9,10,11,12];
const item=(name:string)=>({name,unlocked:0,level:0});
const loadouts:Loadout[]=[
 {items:{武器:item("铁锋"),头盔:item("斥候帽"),胸甲:item("生命战甲"),鞋:item("疾风之靴"),戒指:item("赤玉戒"),饰品:item("生命护符")}},
 {items:{武器:item("铁锋"),头盔:item("静思"),胸甲:item("双环甲"),鞋:item("护踝"),戒指:item("尖晶戒"),饰品:item("生命护符")}}
];
const focus=process.env.BALANCE_FOCUS==="1";
const profiles=[
 {name:"Lv2_无装备",level:2,route:null,equip:false,seed:4101},
 {name:"Lv8_A_无装备",level:8,route:0,equip:false,seed:8203},
 {name:"Lv8_B_制式混合",level:8,route:1,equip:true,seed:9307},
] as const;
type Profile=typeof profiles[number];
let rng=1;Math.random=()=>{rng=(1664525*rng+1013904223)>>>0;return rng/4294967296;};
function build(id:number,p:Profile):HeroBuild{
 const b:HeroBuild={...defaultBuild(id),level:p.level,route:p.route};
 if(p.equip){
  const l=focus?loadouts[0]:loadouts[[0,9,6,7].includes(id)?1:0];if(!validLoadout(id,l))throw Error("illegal gear "+id);b.equipment=l;
 }
 if(p.equip||focus){
  const attack=isMagic(id)?"matk":"atk";b.points.hp=Math.min(4,cap(id,"hp"));b.points[attack]=Math.min(7-b.points.hp,cap(id,attack));
  let rest=7-b.points.hp-b.points[attack];for(const k of ["def","mdef"] as const){const n=Math.min(rest,cap(id,k));b.points[k]+=n;rest-=n;}
 }
 if(!validBuild(id,b))throw Error("illegal build "+id);return b;
}
type Result={winner:number;reason:string;steps:number;score:number[];round:number;deaths:number[]};
function match(a:number[],b:number[],p:Profile,map:MapId,seed:number,duel:boolean,baseline=false):Result{
 rng=seed;const make=(arr:number[])=>({starters:arr,bench:[],builds:Object.fromEntries(arr.map(id=>[id,build(id,p)]))});
 let s=fresh(map,[make(a),make(b)]),steps=0;
 // Controlled combat probe: start at mirrored open central positions; no spawn protection.
 // This is not a new competitive ruleset. The existing battle engine resolves all actions.
 if(duel){const board=mapDef(map).tiles;const find=(q:number,r:number)=>board.findIndex(t=>t.q===q&&t.r===r);
  const p1=find(-2,0),p2=find(2,0);
  if(board[p1]?.ap&&board[p2]?.ap&&!s.objects.some(f=>f.kind==="wall"&&f.hp&&[p1,p2].includes(f.pos))){s.units[a[0]].pos=p1;s.units[b[0]].pos=p2;s.units[a[0]].protection=s.units[b[0]].protection=false;if(s.units[8].side){s.units[8].pos=-1;s.units[8].ready=1;}}
 }
 let winner=0,reason="limit";
 const limit=duel?250:420;
 while(!s.winner&&steps<limit){
  const n=baseline?legacyBotStep(s):tacticalStep(s,duel?"pursuit":"objective");if(n.version!==s.version+1)throw Error("stalled");s=n;steps++;
  for(const u of s.units)if(!Number.isFinite(u.hp)||u.hp<0||u.hp>unitStats(u).hp||u.ap<0||u.ap>(u.id===8?4:10))throw Error("bad unit "+u.id);
  if(duel&&(s.units[a[0]].deaths||s.units[b[0]].deaths)){
   const x=s.units[a[0]].deaths,y=s.units[b[0]].deaths;winner=x===y?0:x>y?2:1;reason=x===y?"simultaneous":"first_defeat";break;
  }
 }
 if(reason==="limit"&&s.winner){winner=s.winner;reason="altar";}
 return {winner,reason,steps,score:s.score,round:s.round,deaths:[a.reduce((n,id)=>n+s.units[id].deaths,0),b.reduce((n,id)=>n+s.units[id].deaths,0)]};
}
const duels:any[]=[],teams:any[]=[];
const pairings=[[[9,10,11],[0,1,2]],[[12,3,11],[4,5,6]],[[9,0,7],[10,2,5]],[[9,11,12],[1,3,4]],[[10,11,12],[0,6,7]],[[9,10,12],[2,5,7]]];
const report=()=>{
 const aggregate=profiles.map(p=>({profile:p.name,heroes:ids.map(id=>{const games=duels.filter(g=>g.profile===p.name&&(g.a===id||g.b===id));const wins=games.filter(g=>g.winner===(g.a===id?1:2)).length,unfinished=games.filter(g=>!g.winner).length;return {id,name:roster[id].name,games:games.length,wins,losses:games.length-wins-unfinished,unfinished};})}));
 const data={profiles:profiles.map(p=>({...p})),equipment:loadouts.map(l=>({loadout:l,score:gearSummary(0,l).score})),aggregate,duels,teams};
 writeFileSync(process.env.BALANCE_OUT??"/tmp/deep-balance.json",JSON.stringify(data,null,2));
};
if(focus){
 const pairs=[[9,0],[10,5],[11,3],[12,2]];
 const gear=profiles[2],bare={...gear,equip:false} as unknown as Profile;
 for(let i=0;i<pairs.length;i++)for(let mapIndex=0;mapIndex<2;mapIndex++)for(const rev of [false,true]){
  const [x,y]=pairs[i],a=rev?y:x,b=rev?x:y,map=mapChoices[mapIndex],seed=7000+i*100+mapIndex;
  for(const [label,p] of [["裸装",bare],["90分装备",gear]] as const)duels.push({profile:label,a,b,map,seed,...match([a],[b],p,map,seed,true)});
 }
 writeFileSync(process.env.BALANCE_OUT??"/tmp/deep-focus.json",JSON.stringify({note:"Lv8 route B, same allocation, map, RNG start and side; no companion in pairings",equipment:loadouts[0],score:gearSummary(0,loadouts[0]).score,duels},null,2));console.error("focused complete "+duels.length);process.exit(0);
}
for(const p of profiles){
 for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)for(const rev of [false,true]){
  const a=ids[rev?j:i],b=ids[rev?i:j],map=mapChoices[(i+j+profiles.indexOf(p))%4],seed=p.seed+i*99+j*17;
  duels.push({profile:p.name,a,b,map,seed,...match([a],[b],p,map,seed,true)});
 }
 report();console.error(p.name+" complete: "+duels.length+" duels");
}
for(const p of profiles.slice(1))for(const [i,[a,b]] of pairings.entries())for(const rev of [false,true])for(let repeat=0;repeat<2;repeat++){
 const x=rev?b:a,y=rev?a:b,map=mapChoices[(i+repeat)%4],seed=p.seed+i*17+repeat*1000;
 teams.push({profile:p.name,a:x,b:y,map,seed,...match(x,y,p,map,seed,false)});
}
report();console.error("complete: "+duels.length+" duels, "+teams.length+" teams");
