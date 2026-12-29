// Server-authoritative cumulative metrics, separate from the fog-limited event journal.
// Historical/in-progress legacy saves never pretend that missing early metrics were zero.
export type HeroMetric={id:number;side:number;damage:number;taken:number;healing:number;received:number;kills:number;deaths:number;altarRounds:number;scoringRounds:number;acted:number};
export type MatchMetrics={fromRevision:number;heroes:Record<number,HeroMetric>;tactical?:TacticalMetrics};
type Identity={id:number;side:number};
export const newMetrics=(fromRevision=0):MatchMetrics=>({fromRevision,heroes:{},tactical:newTacticalMetrics(fromRevision)});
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
export type MatchReport={fromRevision:number;round:number;actions:number;heroes:HeroMetric[];tactical?:TacticalReport};
export function finishedReport(s:{winner:number;round:number;version:number;metrics?:MatchMetrics;units:Identity[]}):MatchReport|undefined{
 if(!s.winner||!s.metrics||s.metrics.fromRevision>=s.version)return;
 return {fromRevision:s.metrics.fromRevision,round:s.round,actions:Object.values(s.metrics.heroes).reduce((sum,h)=>sum+h.acted,0),heroes:Object.values(s.metrics.heroes).sort((a,b)=>a.side-b.side||a.id-b.id),tactical:tacticalReport(s)};
}

// V3.0.67: independent coverage marker for old matches with existing basic metrics.
export type ActionKind="move"|"attack"|"skill"|"branch4"|"branch6"|"branch8"|"gear"|"interact"|"burrow"|"swap"|"end";
export type TacticalHero={id:number;side:number;spent:number;unused:number;steps:number;actions:Partial<Record<ActionKind,number>>;costs:Partial<Record<ActionKind,number>>};
export type ScoreMoment={revision:number;round:number;side:number;score:[number,number]};
export type TacticalMetrics={fromRevision:number;heroes:Record<number,TacticalHero>;scoreMoments:ScoreMoment[]};
export const newTacticalMetrics=(fromRevision=0):TacticalMetrics=>({fromRevision,heroes:{},scoreMoments:[]});
function tacticalRow(m:TacticalMetrics,u:Identity){return m.heroes[u.id]??={id:u.id,side:u.side,spent:0,unused:0,steps:0,actions:{},costs:{}};}
export function tacticalSpend(m:TacticalMetrics,u:Identity,kind:ActionKind,cost:number){const r=tacticalRow(m,u);r.spent+=cost;r.costs[kind]=(r.costs[kind]??0)+cost;if(kind==="move")r.steps++;}
export function tacticalAction(m:TacticalMetrics,u:Identity,command:string){const key:ActionKind=command.startsWith("gear")?"gear":command==="push"?"skill":["enterHole","exitHole","removeHole"].includes(command)?"burrow":command as ActionKind;const r=tacticalRow(m,u);r.actions[key]=(r.actions[key]??0)+1;}
export function tacticalUnused(m:TacticalMetrics,u:Identity,ap:number){tacticalRow(m,u).unused+=Math.max(0,ap);}
export function tacticalScore(m:TacticalMetrics,round:number,revision:number,side:number,score:number[]){m.scoreMoments.push({round,revision,side,score:[score[0],score[1]]});}
export type TacticalReport={fromRevision:number;heroes:TacticalHero[];scoreMoments:ScoreMoment[]};
export function tacticalReport(s:{winner:number;version:number;metrics?:MatchMetrics}):TacticalReport|undefined{
 const t=s.metrics?.tactical;if(!s.winner||!t||t.fromRevision>=s.version)return;
 return {fromRevision:t.fromRevision,heroes:Object.values(t.heroes).sort((a,b)=>a.side-b.side||a.id-b.id),scoreMoments:t.scoreMoments};
}
