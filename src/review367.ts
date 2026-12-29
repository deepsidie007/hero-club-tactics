import type {Fixture,Format} from "./season.js";
import type {HeroMetric,TacticalHero} from "./matchStats.js";
type History={number:number;fixtures:Fixture[]};
export type ReviewFilter={season?:number;format?:Format;includeExtra?:boolean};
export type Result={matches:number;wins:number;draws:number;losses:number};
export type LineupResult=Result&{ids:number[];format:Format;kind:"starters"|"participants"};
export type ReviewHero=Result&{id:number;reports:number;damage:number;taken:number;healing:number;altar:number;scoring:number;tacticalMatches:number;spent:number;unused:number;steps:number};
const blank=():Result=>({matches:0,wins:0,draws:0,losses:0});
function result(r:Result,f:Fixture,side:number){r.matches++;if(f.result===0)r.draws++;else if(f.result===side+1)r.wins++;else r.losses++;}
export const winRate=(r:Result)=>r.matches?Math.round(100*r.wins/r.matches):undefined;
export const apRate=(spent:number,unused:number)=>spent+unused>0?Math.round(100*spent/(spent+unused)):undefined;
export function analyzeHistory(current:History,archive:History[],side:0|1,filter:ReviewFilter={}){
 const seasons=new Map<number,Fixture[]>();for(const a of archive)if(!seasons.has(a.number))seasons.set(a.number,a.fixtures);seasons.set(current.number,current.fixtures);
 const totals=blank(),groups=new Map<string,LineupResult>(),heroes=new Map<number,ReviewHero>(),matches:{season:number;fixture:Fixture}[]=[];
 let basicCoverage=0,tacticalCoverage=0;
 for(const [season,fixtures] of [...seasons].sort((a,b)=>a[0]-b[0])){
  if(filter.season!==undefined&&filter.season!==season)continue;
  const seen=new Set<number>();
  for(const f of fixtures){
   if(f.result===undefined||seen.has(f.id)||filter.format!==undefined&&f.format!==filter.format||f.extra&&!filter.includeExtra)continue;
   seen.add(f.id);matches.push({season,fixture:f});result(totals,f,side);
   const complete=f.report?.fromRevision===0,tactical=f.report?.tactical?.fromRevision===0;
   if(complete)basicCoverage++;if(tactical)tacticalCoverage++;
   // Exact starters only when recorded; historical appearances are a distinct group.
   const kind=f.starters?.[side]?"starters":"participants";
   const ids=[...new Set((f.starters?.[side]??f.participants?.[side]??[]).filter(id=>id!==8))].sort((a,b)=>a-b);
   if(ids.length){const key=[f.format,kind,...ids].join(":");let g=groups.get(key);if(!g){g={...blank(),ids,format:f.format,kind};groups.set(key,g);}result(g,f,side);}
   for(const id of new Set((f.participants?.[side]??f.starters?.[side]??[]).filter(id=>id!==8))){
    let h=heroes.get(id);if(!h){h={...blank(),id,reports:0,damage:0,taken:0,healing:0,altar:0,scoring:0,tacticalMatches:0,spent:0,unused:0,steps:0};heroes.set(id,h);}result(h,f,side);
    if(complete){const m:HeroMetric|undefined=f.report?.heroes.find(m=>m.id===id&&m.side===side+1);if(m){h.reports++;h.damage+=m.damage;h.taken+=m.taken;h.healing+=m.healing;h.altar+=m.altarRounds;h.scoring+=m.scoringRounds;}}
    if(tactical){const t:TacticalHero|undefined=f.report?.tactical?.heroes.find(m=>m.id===id&&m.side===side+1);if(t){h.tacticalMatches++;h.spent+=t.spent;h.unused+=t.unused;h.steps+=t.steps;}}
   }
  }
 }
 return {totals,basicCoverage,tacticalCoverage,matches:matches.reverse(),seasons:[...seasons.keys()].sort((a,b)=>b-a),lineups:[...groups.values()].sort((a,b)=>b.matches-a.matches||b.wins-a.wins),heroes:[...heroes.values()].sort((a,b)=>b.matches-a.matches||a.id-b.id)};
}
export function reviewAdvice(data:ReturnType<typeof analyzeHistory>){
 const out:string[]=[];
 if(data.totals.matches===0)return ["完成比赛后查看真实战绩与训练建议。"];
 if(data.totals.matches<5)out.push("样本不足5场，暂不据此评定英雄强弱或调整阵容。");
 if(data.tacticalCoverage===0)out.push("尚无完整新版AP记录；请完成新版对局后再比较行动效率。");
 const unused=data.heroes.filter(h=>h.tacticalMatches>=2&&h.spent+h.unused>0&&h.unused>0).sort((a,b)=>(apRate(a.spent,a.unused)??100)-(apRate(b.spent,b.unused)??100))[0];
 if(unused&&apRate(unused.spent,unused.unused)!<75)out.push("部分英雄主动结束时剩余AP较多，建议检查其移动路线与技能时机；保留AP也可能是合理决策。");
 if(data.basicCoverage<data.totals.matches)out.push("部分旧比赛缺少完整统计，平均值仅以有完整记录的实际出场样本计算。");
 if(!out.length)out.push("对照本队多场同赛制记录，再结合录像判断祭坛站位、行动顺序与技能时机。");
 return out;
}
