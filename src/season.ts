import {noBenefits,type FacilityBenefits} from "./facilityBenefits354.js";
import {awardAppearanceXP,type XPAward} from "./experience352.js";
import {finishedReport,type MatchReport} from "./matchStats.js";
import {careerView} from "./career.js";
import {createRecruit,applyRecruit,advanceExpired,recruitPool,counts,type Side,type Recruit} from "./recruitment.js";
import {fresh,play,view,type Lineup} from "./hex.js";
import {seasonMaps,mapDef,type MapId} from "./mapFeatures.js";
export type Format=1|3|5;
export type Outcome=0|1|2; // 0 draw, 1 blue, 2 red; only server settlement may supply this.
export const version="3.0.75-candidate";
export const points:Record<Format,[number,number,number]>={1:[3,1,0],3:[5,2,0],5:[7,3,0]};
export const prize:Record<Format,[number,number,number]>={1:[30,25,20],3:[50,43,35],5:[70,60,50]};
type Pair<T>=[T,T];
export type Fixture={id:number;format:Format;extra:boolean;result?:Outcome;score?:number[];participants?:Pair<number[]>;reward?:Pair<number>;report?:MatchReport;starters?:Pair<number[]>;xpAwards?:XPAward[];facilityRewards?:{hall:Pair<number>;honors:Pair<number>}};
type Battle=ReturnType<typeof fresh>;
type Preparation={fixture:number;phase:"ban"|"lineup"|"deploy"|"battle";bans:Pair<MapId|null>;mapId:MapId|null;lineups:Pair<Lineup|null>;deploy:Pair<number[]|null>;battle:Battle|null;played:Pair<number[]>;hallBonus?:Pair<number>};
type Archive={number:number;fixtures:Fixture[];points:Pair<number>;wins:Pair<number>;champion:Outcome;cash:Pair<number>;draft:Pair<number>;recruit:Recruit};
export type Season={honorBonus?:Pair<number>;version:number;number:number;recruit:Recruit|null;ready:Pair<boolean>;openReady:Pair<boolean>;fixtures:Fixture[];current:Preparation|null;lastBattle:Battle|null;points:Pair<number>;wins:Pair<number>;systemIncome:Pair<number>;fragments:Pair<number>;cores:Pair<number>;subsidy:Pair<number>;champion:Outcome|null;archive:Archive[];ledger:{season:number;fixture:number;side:Side;amount:number;reason:string}[]};
export const initialSeason=():Season=>({version:0,number:1,recruit:null,ready:[false,false],openReady:[false,false],fixtures:[],current:null,lastBattle:null,points:[0,0],wins:[0,0],systemIncome:[0,0],fragments:[0,0],cores:[0,0],subsidy:[0,0],champion:null,archive:[],ledger:[]});
export function schedule(random:(n:number)=>number):Fixture[]{
 const formats:Format[]=[1,1,3,3,3,3,5,5,5,5];
 for(let i=formats.length-1;i>0;i--){const j=random(i+1);if(!Number.isInteger(j)||j<0||j>i)throw Error("随机源无效");[formats[i],formats[j]]=[formats[j],formats[i]];}
 return formats.map((format,i)=>({id:i+1,format,extra:false}));
}
function fail(m:string):never{throw Error(m)}
const both=(a:Pair<boolean>)=>a.every(Boolean);
const active=(s:Season)=>s.fixtures.find(f=>f.result===undefined);
const owned=(s:Season,side:Side)=>s.recruit!.signed.filter(h=>h.owner===side);
const tuple=<T>(a:T,b:T):Pair<T>=>[a,b];
export function eligibleRoster(r:Recruit|null){return !!r&&r.phase==="management"&&r.size===12&&r.signed.length===12&&new Set(r.signed.map(h=>h.id)).size===12&&recruitPool(12).every(id=>r.signed.some(h=>h.id===id))&&counts(r).every(n=>n>=5&&n<=7);}
function credit(s:Season,side:Side,amount:number,fixture:number,reason:string,countIncome=true){
 s.recruit!.cash[side]=Math.round((s.recruit!.cash[side]+amount)*100)/100;if(countIncome)s.systemIncome[side]=Math.round((s.systemIncome[side]+amount)*100)/100;s.ledger.push({season:s.number,fixture,side,amount,reason});
}
// Called only from trusted battle result or unit tests, never from HTTP client.
export function settle(s:Season,result:Outcome,score:number[],participants:Pair<number[]>,formalXP=false){
 const f=active(s);if(!f||!s.current||s.current.fixture!==f.id||f.result!==undefined)fail("赛事已结算或未开赛");
 if(![0,1,2].includes(result))fail("赛果无效");
 if(formalXP)f.facilityRewards={hall:[0,0],honors:[0,0]};
 if(formalXP){f.xpAwards=awardAppearanceXP(s.recruit!.signed,participants,f.extra);if(f.xpAwards.length)s.recruit!.version++;}
 f.result=result;f.score=[...score];f.participants=structuredClone(participants);f.reward=[0,0];f.report=s.current.battle?finishedReport(s.current.battle):undefined;if(s.current.lineups?.every(Boolean))f.starters=tuple([...s.current.lineups[0]!.starters],[...s.current.lineups[1]!.starters]);
 if(!f.extra){
  for(const side of [0,1] as const){const idx=result===0?1:result===side+1?0:2;const n=prize[f.format][idx];s.points[side]+=points[f.format][idx];if(idx===0)s.wins[side]++;credit(s,side,n,f.id,"比赛奖励");s.fragments[side]++;f.reward[side]=n;
   const bonus=formalXP?s.current?.hallBonus?.[side]??0:0;if(bonus>0){credit(s,side,bonus,f.id,"总部赛事补贴",false);f.facilityRewards!.hall[side]=bonus;}
   for(const h of owned(s,side))if(participants[side].includes(h.id))h.played++;
  }
 }
 s.lastBattle=s.current?.battle??null;s.current=null;
 if(active(s))return;
 const diff=s.points[0]-s.points[1]||s.wins[0]-s.wins[1];
 if(!f.extra&&!diff){s.fixtures.push({id:11,format:5,extra:true});return;}
 const champion:Outcome=f.extra?result:diff>0?1:2;
 s.champion=champion;
 if(champion!==0){const loser=(2-champion) as Side,winner=(1-loser) as Side;const gap=s.systemIncome[winner]-s.systemIncome[loser];const n=Math.max(0,Math.min(100-s.subsidy[loser],Math.floor(gap*40)/100));if(n){credit(s,loser,n,f.id,"赛季落后补贴");s.subsidy[loser]+=n;}}
 for(const side of [0,1] as const){credit(s,side,champion===0?85:champion===side+1?100:70,f.id,"赛季奖金");s.cores[side]++;const bonus=formalXP&&s.fixtures.filter(f=>!f.extra&&f.result!==undefined).length===10?s.honorBonus?.[side]??0:0;if(bonus>0){credit(s,side,bonus,f.id,"荣誉殿堂赛季赞助",false);f.facilityRewards!.honors[side]=bonus;}}
 s.archive.push({number:s.number,fixtures:structuredClone(s.fixtures),points:[...s.points],wins:[...s.wins],champion,cash:[...s.recruit!.cash],draft:[...s.recruit!.draft],recruit:structuredClone(s.recruit!)});
}
export function applySeason(original:Season,side:Side,b:any,now:number,random:(n:number)=>number,formalXP=false,benefits:Pair<FacilityBenefits>=[noBenefits,noBenefits]):Season{
 const s=structuredClone(original);const a=b.action;
 if(a==="joinTrial"){s.ready[side]=true;if(both(s.ready)&&!s.recruit)s.recruit=createRecruit(12,5,7,random(2) as Side,now);}
 else if(a==="recruit"){
  if(!s.recruit||s.current)fail("当前不能进行培养或选秀");
  const r=s.recruit!;advanceExpired(r,now);
  if(b.recruitVersion!==r.version)fail("选秀状态已更新");
  s.recruit=applyRecruit(r,side,b.command,now,formalXP,benefits[side]);
 }else if(a==="openSeason"){
  if(!eligibleRoster(s.recruit))fail("需先完成12人选秀");
  if(s.current||s.fixtures.length&&s.champion===null)fail("赛季进行中");
  s.openReady[side]=true;
  if(both(s.openReady)){
   if(s.champion!==null){s.number++;s.recruit!.draft[0]+=400;s.recruit!.draft[1]+=400;}
   s.honorBonus=formalXP?[benefits[0].honors,benefits[1].honors]:undefined;s.fixtures=schedule(random);s.points=[0,0];s.wins=[0,0];s.subsidy=[0,0];s.champion=null;s.openReady=[false,false];
  }
 }else if(a==="cancelOpenSeason"){
  if(!formalXP||s.current||s.fixtures.length&&s.champion===null||!s.openReady[side])fail("当前没有可撤回的开赛确认");
  s.openReady[side]=false;
 }else if(a==="prepare"){
  const f=active(s);if(!f||s.current||!eligibleRoster(s.recruit))fail("无可准备赛事");
  s.lastBattle=null;s.current={fixture:f!.id,phase:"ban",bans:[null,null],mapId:null,lineups:[null,null],deploy:[null,null],battle:null,played:[[],[]],...(formalXP?{hallBonus:[benefits[0].hall,benefits[1].hall] as Pair<number>}:{})};
 }else {
  const p=s.current,f=active(s);if(!p||!f||p.fixture!==f.id)fail("当前无赛事");
  const m=p!,fixture=f!;
  if(a==="ban"){
   if(m.phase!=="ban"||m.bans[side]||!seasonMaps[fixture.format].includes(b.mapId))fail("禁图无效");
   m.bans[side]=b.mapId;
   if(m.bans.every(Boolean)){const pool=seasonMaps[fixture.format],remain=pool.filter(x=>!m.bans.includes(x)),choice=remain.length?remain:pool;m.mapId=choice[random(choice.length)];m.phase="lineup";}
  }else if(a==="lineup"){
   if(m.phase!=="lineup"||m.lineups[side])fail("阵容已锁定或步骤不符");
   const ids=b.starters,bench=b.bench;
   const limit=fixture.format===1?0:2;
   if(!Array.isArray(ids)||!Array.isArray(bench)||ids.length!==fixture.format||bench.length>limit||new Set([...ids,...bench]).size!==ids.length+bench.length)fail("阵容人数无效");
   const roster=owned(s,side);if(![...ids,...bench].every(id=>Number.isInteger(id)&&roster.some(h=>h.id===id)))fail("只能选择所属英雄");
   // No client supplied build accepted; server snapshot from signed heroes.
   m.lineups[side]={starters:[...ids],bench:[...bench],builds:Object.fromEntries(roster.filter(h=>ids.includes(h.id)||bench.includes(h.id)).map(h=>[h.id,structuredClone(h.build)]))};
   if(m.lineups.every(Boolean))m.phase="deploy";
  }else if(a==="deploy"){
   const l=m.lineups[side];if(m.phase!=="deploy"||!l||m.deploy[side]||!m.mapId)fail("不可部署");
   const cells=b.positions;const board=mapDef(m.mapId!).tiles;const home=side===0?"blue":"red";
   if(!Array.isArray(cells)||cells.length!==fixture.format||new Set(cells).size!==cells.length||!cells.every(k=>Number.isInteger(k)&&board[k]?.spawn===home&&board[k].ap))fail("出生位置无效");
   m.deploy[side]=[...cells];
   if(m.deploy.every(Boolean)){m.battle=fresh(m.mapId!,m.lineups as Pair<Lineup>,{mode:fixture.format,positions:m.deploy as Pair<number[]>});m.phase="battle";m.played=tuple([...m.lineups[0]!.starters],[...m.lineups[1]!.starters]);}
  }else if(a==="battle"){
   if(m.phase!=="battle"||!m.battle||b.battleVersion!==m.battle.version||typeof b.command!=="string"||!Number.isInteger(b.target))fail("对战状态已更新或请求无效");
   m.battle=play(m.battle!,side+1,b.command,b.target,b.movePath);
   for(const u of m.battle.units)if(u.side&&u.id!==8&&u.pos>=0&&!m.played[u.side-1].includes(u.id))m.played[u.side-1].push(u.id);
   if(m.battle.winner)settle(s,m.battle.winner as Outcome,m.battle.score,m.played,formalXP);
  }else fail("无效操作");
 }
 s.version++;return s;
}
export function seasonView(s:Season,side:Side,includeCareer=true,formalXP=false){
 const p=s.current,r=s.recruit;
 return {version:s.version,number:s.number,side,facilityCommitments:formalXP?{honors:s.honorBonus?.[side]??0,hall:p?.hallBonus?.[side]??0}:undefined,career:includeCareer?careerView(s,formalXP?side:undefined):undefined,ready:s.ready,openReady:s.openReady,fixtures:s.fixtures,points:s.points,wins:s.wins,champion:s.champion,fragments:s.fragments[side],cores:s.cores[side],cash:r?.cash[side],eligible:eligibleRoster(r),owned:r?owned(s,side):[],archive:s.archive.map(({number,fixtures,points,wins,champion})=>({number,fixtures,points,wins,champion})),ledger:s.ledger.filter(x=>x.side===side),current:p?{fixture:p.fixture,phase:p.phase,mapId:p.mapId,ban:p.bans[side],banReady:p.bans.map(Boolean),lineup:p.lineups[side],lineupReady:p.lineups.map(Boolean),revealed:p.phase==="deploy"||p.phase==="battle"?p.lineups:null,deploy:p.deploy[side],deployReady:p.deploy.map(Boolean),battle:p.battle?view(p.battle,side+1):null}:null,formalLocked:true};
}
