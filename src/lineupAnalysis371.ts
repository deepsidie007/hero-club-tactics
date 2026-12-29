// Read-only scouting: use the battle engine's static stats and confirmed talent nodes.
// Only the already-redacted season view may supply opponent data.
import {roster,unitStats,costs,type Lineup} from "./hex.js";
import {branchNodes,hasNode,validBuild,spent} from "./growth.js";
import {gearSummary,isMagic,slots} from "./equipment.js";
import {gearConflicts,type TacticDraft,type TacticalHero} from "./tactics366.js";
export type MatchPreparation={phase?:string;lineup?:Lineup|null;revealed?:Array<Lineup|null>|null};
type Side=0|1;
export function lockedHeroes(l:Lineup|null|undefined):TacticalHero[]{
 if(!l)return [];
 return [...new Set([...l.starters,...l.bench])].flatMap(id=>{
  const b=l.builds?.[id];return Number.isInteger(id)&&id!==8&&validBuild(id,b)?[{id,build:b}]:[];
 });
}
export function scoutingInput(draft:TacticDraft,own:TacticalHero[],p:MatchPreparation|null|undefined,side:Side){
 const reveal=(p?.phase==="deploy"||p?.phase==="battle")&&p.revealed?.length===2&&!!p.revealed[0]&&!!p.revealed[1];
 const l=reveal?p!.revealed![side]:p?.lineup;
 const opponent=reveal?p!.revealed![1-side]:null;
 return {ownDraft:l?{format:draft.format,starters:l.starters,bench:l.bench}:draft,own:l?lockedHeroes(l):own,locked:!!l,
  opponent:opponent?{draft:{format:draft.format,starters:opponent.starters,bench:opponent.bench},heroes:lockedHeroes(opponent)}:null};
}
const name=(id:number)=>roster[id]?.name??"英雄 "+id;
const node=(h:TacticalHero,r:0|1,l:number)=>hasNode(h,r,l);
export function analyzeLineup371(d:TacticDraft,own:TacticalHero[]){
 const selected=[...new Set([...d.starters,...d.bench])].flatMap(id=>{
  const h=own.find(x=>x.id===id);if(!h||!validBuild(id,h.build))return [];
  const stats=unitStats(h),gear=gearSummary(id,h.build.equipment);
  return [{...h,stats,gear,isStarter:d.starters.includes(id),mainMagic:isMagic(id),
   talents:(branchNodes[id]??[]).filter(n=>node(h,n.route,n.level)),unspent:h.build.level-1-spent(h.build),
   equipped:slots.filter(slot=>!!h.build.equipment?.items[slot]).length}];
 });
 const starters=selected.filter(h=>h.isStarter),has=(id:number)=>starters.find(h=>h.id===id);
 const sum=(k:"hp"|"ap"|"mov"|"spd")=>starters.reduce((n,h)=>n+h.stats[k],0);
 const antiheal=starters.filter(h=>h.id===2&&node(h,0,8)||h.id===10&&node(h,1,4));
 const heal=starters.filter(h=>h.id===6||h.id===7),magic=starters.filter(h=>h.mainMagic);
 const area=starters.filter(h=>h.id===3&&node(h,1,4)||h.id===11&&node(h,0,6));
 const combos:{title:string;detail:string}[]=[];
 const add=(title:string,detail:string)=>combos.push({title,detail});
 if(d.format!==1){
  if(has(0)&&heal.length)add("承压与续航","铁城嘲讽限制攻击与移动方向；"+heal.map(h=>name(h.id)).join("、")+"可提供治疗。注意站位与治疗射程。");
  if(has(3)&&has(12))add("位移与封路","星坠引力／斥力改变站位，机枢路障阻碍移动及视线。先检查合法落点，再决定建造位置。");
  if(has(3)&&has(11)&&node(has(11)!,0,6))add("聚拢与范围伤害","星坠可改变敌方站位；炎爆术可打击范围，但敌我均受伤，避免聚拢己方。");
  if(has(9)&&node(has(9)!,1,4)&&magic.length)add("降法防与法术输出","破镜斩降低法防，可为"+magic.map(h=>name(h.id)).join("、")+"创造后续输出窗口，注意行动顺序。");
  if(has(1)&&has(7)&&node(has(7)!,0,4))add("限制移动与召唤压力","沧澜寒流缠绕降低MOV，闻骨及骸骨狼可限制逃离路线；狼不计首发人数或祭坛占领。");
 }
 const tips:string[]=[];
 if(d.format===1)tips.push("1V1首个英雄阵亡判负；没有替补，不按祭坛或团队治疗覆盖评价。");
 else tips.push(d.format+"V"+d.format+"以祭坛12分获胜；搭配、站位与替补需围绕控点，不只追求击杀。");
 if(starters.length!==d.format)tips.push("首发未填满或存在无效培养数据，暂不比较双方完整阵容。");
 if(d.format!==1&&starters.length===d.format&&!heal.length)tips.push("首发无典型治疗英雄，规划撤离与替补。");
 if(d.format!==1&&starters.length===d.format&&d.bench.length===0)tips.push("未配置替补；可用替补位不会自动补英雄。");
 if(area.length)tips.push(area.map(h=>name(h.id)).join("、")+"已解锁可波及友方的范围技能，施放前确认范围。");
 for(const h of starters)if(h.stats.ap<costs[h.id])tips.push(name(h.id)+"基础 AP 不足以施放其基础主动技能。");
 return {selected,starters,total:{hp:sum("hp"),ap:sum("ap"),mov:sum("mov")},complete:starters.length===d.format,antiheal,heal,magic,combos,tips,conflicts:gearConflicts(d,own)};
}
export function matchup371(own:ReturnType<typeof analyzeLineup371>,enemy:ReturnType<typeof analyzeLineup371>){
 if(!own.complete||!enemy.complete)return {available:false,tips:[],order:[]};
 const tips:string[]=[];
 if(enemy.heal.length)tips.push(own.antiheal.length?"对方有治疗："+own.antiheal.map(h=>name(h.id)).join("、")+"已解锁受疗削弱技能，择机覆盖治疗目标。":"对方有治疗，本队首发未解锁听风致命狙击或夜刃受疗削弱路线；可通过集中输出应对。");
 if(enemy.antiheal.length&&own.heal.length)tips.push("对方"+enemy.antiheal.map(h=>name(h.id)).join("、")+"拥有已解锁的受疗削弱；留意治疗时机。");
 if(enemy.starters.some(h=>h.id===9)&&own.magic.length)tips.push("对方镜卫具备魔法护盾；法术英雄应观察护盾持续时间，不将其当作普通生命直接比较。");
 if(enemy.starters.some(h=>h.id===12))tips.push("对方机枢可建造阻碍移动与视线的路障；预留绕路或拆除所需行动点。");
 if(enemy.starters.some(h=>h.id===3))tips.push("对方星坠可拉近或推开英雄；避免将关键英雄放在不利落点附近。");
 if(enemy.starters.some(h=>h.id===4||h.id===10))tips.push("对方有潜地／瞬移接敌手段；单凭基础MOV不能判断安全距离。");
 const order=[...own.starters.map(h=>({id:h.id,spd:h.stats.spd,side:"own" as const})),...enemy.starters.map(h=>({id:h.id,spd:h.stats.spd,side:"enemy" as const}))].sort((a,b)=>b.spd-a.spd||a.id-b.id);
 return {available:true,tips,order};
}
