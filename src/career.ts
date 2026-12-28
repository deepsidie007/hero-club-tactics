import {experienceOf,experienceProgress,type HeroExperience} from "./experience352.js";
import type {Season,Fixture,Format} from './season.js';
import type {Side} from './recruitment.js';
type RecordLine={season:number;fixture:number;format:Format;club:Side;result:'win'|'draw'|'loss';extra:boolean;xp?:number};
const stats=()=>({matches:0,wins:0,draws:0,losses:0,extra:0,formats:{1:0,3:0,5:0}});
type Stats=ReturnType<typeof stats>;
function add(s:Stats,f:Fixture,side:Side){if(f.extra){s.extra++;return;}s.matches++;s.formats[f.format]++;if(f.result===0)s.draws++;else if(f.result===side+1)s.wins++;else s.losses++;}
export function careerView(s:Season,experienceSide?:Side){
 const heroes=Object.fromEntries((s.recruit?.signed??[]).map(h=>[h.id,{id:h.id,owner:h.owner,history:h.history,protection:h.played,stats:stats(),clubs:[stats(),stats()],matches:[] as RecordLine[],...(experienceSide===h.owner?{experience:experienceOf(h),growth:experienceProgress(h)}:{})}])) as Record<number,{id:number;owner:Side;history:NonNullable<Season['recruit']>['signed'][number]['history'];protection:number;stats:Stats;clubs:Stats[];matches:RecordLine[];experience?:HeroExperience;growth?:ReturnType<typeof experienceProgress>}>;
 const clubs=[0,1].map(side=>({side,stats:stats(),champions:0,runnersUp:0,shared:0,seasons:0,honors:[] as {season:number;honor:'champion'|'runnerUp'|'shared';points:number;wins:number}[]}));
 const seasons=new Map(s.archive.map(a=>[a.number,a.fixtures]));if(!seasons.has(s.number))seasons.set(s.number,s.fixtures);
 for(const [season,fixtures] of seasons){const seen=new Set<number>();for(const f of fixtures){if(f.result===undefined||seen.has(f.id))continue;seen.add(f.id);
  for(const side of [0,1] as const){add(clubs[side].stats,f,side);for(const id of new Set(f.participants?.[side]??[])){const h=heroes[id];if(!h||id===8)continue;add(h.stats,f,side);add(h.clubs[side],f,side);h.matches.push({season,fixture:f.id,format:f.format,club:side,result:f.result===0?'draw':f.result===side+1?'win':'loss',extra:f.extra,...(f.xpAwards?{xp:f.xpAwards.find(a=>a.hero===id&&a.side===side)?.amount??0}:{})});}}
 }}
 const archives=new Set<number>();for(const a of s.archive){if(archives.has(a.number))continue;archives.add(a.number);for(const side of [0,1] as const){const c=clubs[side];c.seasons++;const honor=a.champion===0?'shared':a.champion===side+1?'champion':'runnerUp';if(honor==='shared')c.shared++;else if(honor==='champion')c.champions++;else c.runnersUp++;c.honors.push({season:a.number,honor,points:a.points[side],wins:a.wins[side]});}}
 return {heroes,clubs};
}
