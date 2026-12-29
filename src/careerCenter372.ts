// Pure read-only projections of settled fixtures and the viewer's own recruitment state.
// Never expose the live preparation object, enemy builds, or another world's data.
import type {Season,Fixture,Format,Outcome} from "./season.js";
import type {Side} from "./recruitment.js";
import {experienceOf,experienceProgress} from "./experience352.js";
export type CareerMode="trial"|"permanent";
export type CareerMetric={damage:number;taken:number;healing:number;kills:number;deaths:number;altarRounds:number;scoringRounds:number};
const fields=["damage","taken","healing","kills","deaths","altarRounds","scoringRounds"] as const;
const heroId=(id:number)=>Number.isInteger(id)&&id>=0&&id<=12&&id!==8;
function totals():CareerMetric{return {damage:0,taken:0,healing:0,kills:0,deaths:0,altarRounds:0,scoringRounds:0}}
function metric(f:Fixture,id:number,side:Side):CareerMetric|null{
 // Only full reports, exactly one valid row for that hero and side; missing row is unknown.
 if(f.report?.fromRevision!==0||!Array.isArray(f.report.heroes))return null;
 const rows=f.report.heroes.filter(h=>h.id===id&&h.side===side+1);
 if(rows.length!==1||!fields.every(k=>Number.isFinite(rows[0][k])&&rows[0][k]>=0))return null;
 return Object.fromEntries(fields.map(k=>[k,rows[0][k]])) as CareerMetric;
}
export type CareerAppearance={id:number;role:"starter"|"substitute"|"unknown";metric:CareerMetric|null;xp:number|null};
export type CareerMatch={season:number;fixture:number;format:Format;extra:boolean;outcome:"win"|"draw"|"loss";score:number[]|null;reward:number|null;rosterKnown:boolean;appearances:CareerAppearance[]};
type CareerSeason={number:number;points:number;wins:number;champion:Outcome|null;archived:boolean;income:{reason:string;amount:number}[]};
export function careerCenter372(s:Season|null|undefined,side:Side,mode:CareerMode,formalEnabled:boolean){
 const current=(s?.recruit?.signed??[]).filter(h=>h.owner===side&&heroId(h.id)).map(h=>({
  id:h.id,level:h.build.level,protection:h.played,history:structuredClone(h.history??[]),
  gear:Object.entries(h.build.equipment?.items??{}).flatMap(([slot,g])=>g?[{slot,name:g.name,level:g.level}]:[]),
  ...(mode==="permanent"?{growth:experienceProgress(h),upgrades:structuredClone(experienceOf(h).upgrades)}:{})
 }));
 const years=new Map<number,{fixtures:Fixture[];points:number;wins:number;champion:Outcome|null;archived:boolean}>();
 if(s){
  for(const a of s.archive??[])if(!years.has(a.number))years.set(a.number,{fixtures:a.fixtures,points:a.points[side],wins:a.wins[side],champion:a.champion,archived:true});
  if(!years.has(s.number))years.set(s.number,{fixtures:s.fixtures,points:s.points[side],wins:s.wins[side],champion:s.champion,archived:false});
 }
 const matches:CareerMatch[]=[],seasons:CareerSeason[]=[];
 for(const [number,y] of [...years].sort(([a],[b])=>a-b)){
  const seen=new Set<number>();
  for(const f of y.fixtures??[]){
   if(![0,1,2].includes(f.result as number)||![1,3,5].includes(f.format)||seen.has(f.id))continue;
   seen.add(f.id);
   const p=f.participants?.[side],st=f.starters?.[side],ids=[...new Set(Array.isArray(p)?p:[])].filter(heroId),known=Array.isArray(p)&&ids.length>=f.format;
   const appearances=ids.map(id=>({
    id,role:(Array.isArray(st)&&st.filter(heroId).length===f.format?st.includes(id)?"starter":"substitute":"unknown") as CareerAppearance["role"],
    metric:metric(f,id,side),
    xp:mode==="permanent"&&Array.isArray(f.xpAwards)?f.xpAwards.filter(a=>a.hero===id&&a.side===side).reduce((n,a)=>n+a.amount,0):null
   }));
   matches.push({season:number,fixture:f.id,format:f.format,extra:!!f.extra,outcome:f.result===0?"draw":f.result===side+1?"win":"loss",
    score:Array.isArray(f.score)&&f.score.length===2?[f.score[side],f.score[1-side]]:null,
    reward:Array.isArray(f.reward)&&Number.isFinite(f.reward[side])?f.reward[side]:null,rosterKnown:known,appearances});
  }
  const income=new Map<string,number>();for(const e of s?.ledger??[])if(e.season===number&&e.side===side&&Number.isFinite(e.amount))income.set(e.reason,(income.get(e.reason)??0)+e.amount);
  seasons.push({number,points:y.points,wins:y.wins,champion:y.champion,archived:y.archived,income:[...income].map(([reason,amount])=>({reason,amount}))});
 }
 // The release gate is kept intact: only completed records and one's own management data.
 return {mode,side,formalLocked:mode==="permanent"&&!formalEnabled,exists:!!s,number:s?.number??1,current,seasons,matches};
}
export type CareerCenter=ReturnType<typeof careerCenter372>;
export type HeroCareerStats={id:number;matches:number;wins:number;draws:number;losses:number;extra:number;starts:number;substitutes:number;unknownRole:number;reported:number;altarMatches:number;altarReported:number;metric:CareerMetric;xp:number|null};
const empty=(id:number):HeroCareerStats=>({id,matches:0,wins:0,draws:0,losses:0,extra:0,starts:0,substitutes:0,unknownRole:0,reported:0,altarMatches:0,altarReported:0,metric:totals(),xp:null});
export function summarizeCareer372(data:CareerCenter,season:number|null,format:Format|null){
 const rows=data.matches.filter(m=>(season===null||m.season===season)&&(format===null||m.format===format));
 const regular=rows.filter(m=>!m.extra),heroes=new Map<number,HeroCareerStats>();
 for(const h of data.current)heroes.set(h.id,empty(h.id));
 for(const m of rows)for(const a of m.appearances){
  const h=heroes.get(a.id)??empty(a.id);heroes.set(a.id,h);
  if(m.extra){h.extra++;continue}
  h.matches++;if(m.outcome==="win")h.wins++;else if(m.outcome==="draw")h.draws++;else h.losses++;
  if(a.role==="starter")h.starts++;else if(a.role==="substitute")h.substitutes++;else h.unknownRole++;
  if(m.format!==1)h.altarMatches++;
  if(a.metric){h.reported++;if(m.format!==1)h.altarReported++;
   for(const k of fields)if(m.format!==1||k!=="altarRounds"&&k!=="scoringRounds")h.metric[k]+=a.metric[k];
  }
  if(a.xp!==null)h.xp=(h.xp??0)+a.xp;
 }
 const list=[...heroes.values()].sort((a,b)=>b.matches-a.matches||a.id-b.id);
 const complete=regular.every(m=>m.rosterKnown),played=list.filter(h=>h.matches>0);
 function leaders(key:"wins"|"damage"|"healing"|"altarRounds"){
  // Suppress misleading winners rather than comparing partial histories.
  if(!complete||!played.length)return null;
  const pool=key==="altarRounds"?played.filter(h=>h.altarMatches>0):played;
  if(!pool.length||key!=="wins"&&pool.some(h=>key==="altarRounds"?h.altarReported!==h.altarMatches:h.reported!==h.matches))return null;
  const value=(h:HeroCareerStats)=>key==="wins"?h.wins:h.metric[key],max=Math.max(...pool.map(value));
  return max>0?{value:max,ids:pool.filter(h=>value(h)===max).map(h=>h.id)}:null;
 }
 return {rows,regular:regular.length,wins:regular.filter(m=>m.outcome==="win").length,draws:regular.filter(m=>m.outcome==="draw").length,losses:regular.filter(m=>m.outcome==="loss").length,extra:rows.length-regular.length,knownRoster:regular.filter(m=>m.rosterKnown).length,
  heroStats:list,leaders:{wins:leaders("wins"),damage:leaders("damage"),healing:leaders("healing"),altarRounds:leaders("altarRounds")}};
}
