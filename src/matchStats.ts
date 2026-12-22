// Server-authoritative cumulative metrics, separate from the fog-limited event journal.
// Historical/in-progress legacy saves never pretend that missing early metrics were zero.
export type HeroMetric={id:number;side:number;damage:number;taken:number;healing:number;received:number;kills:number;deaths:number;altarRounds:number;scoringRounds:number;acted:number};
export type MatchMetrics={fromRevision:number;heroes:Record<number,HeroMetric>};
type Identity={id:number;side:number};
export const newMetrics=(fromRevision=0):MatchMetrics=>({fromRevision,heroes:{}});
function row(m:MatchMetrics,u:Identity){return m.heroes[u.id]??=( {id:u.id,side:u.side,damage:0,taken:0,healing:0,received:0,kills:0,deaths:0,altarRounds:0,scoringRounds:0,acted:0});}
export function metricAct(m:MatchMetrics,u:Identity){row(m,u).acted++;}
export function metricDamage(m:MatchMetrics,target:Identity,amount:number,source?:Identity,lethal=false){
 if(amount<=0)return;row(m,target).taken+=amount;
 if(source&&source.side&&source.side!==target.side){const r=row(m,source);r.damage+=amount;if(lethal&&target.id!==8)r.kills++;}
}
export function metricHeal(m:MatchMetrics,target:Identity,amount:number,source?:Identity){
 if(amount<=0)return;row(m,target).received+=amount;if(source?.side===target.side)row(m,source).healing+=amount;
}
export function metricDeath(m:MatchMetrics,u:Identity){row(m,u).deaths++;}
export function metricAltar(m:MatchMetrics,units:Identity[],scoringSide:number){for(const u of units){const r=row(m,u);r.altarRounds++;if(u.side===scoringSide)r.scoringRounds++;}}
export type MatchReport={fromRevision:number;round:number;actions:number;heroes:HeroMetric[]};
export function finishedReport(s:{winner:number;round:number;version:number;metrics?:MatchMetrics;units:Identity[]}):MatchReport|undefined{
 if(!s.winner||!s.metrics||s.metrics.fromRevision>=s.version)return;
 return {fromRevision:s.metrics.fromRevision,round:s.round,actions:Object.values(s.metrics.heroes).reduce((sum,h)=>sum+h.acted,0),heroes:Object.values(s.metrics.heroes).sort((a,b)=>a.side-b.side||a.id-b.id)};
}
