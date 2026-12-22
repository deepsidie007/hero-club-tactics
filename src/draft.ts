import {validBuild,defaultBuild,type HeroBuild} from "./growth.js";
import {fresh,type Lineup} from "./hex.js";
import {DEFAULT_MAP,type MapId} from "./mapFeatures.js";
export const pools:Record<number,number[]>={1:[0,2,4,7,9,10],2:[1,3,5,6,11,12]};
export type Draft={phase:"draft";mapId:MapId;version:number;picks:[Lineup|null,Lineup|null];saved?:[Record<number,HeroBuild>,Record<number,HeroBuild>]};
export const createDraft=(mapId:MapId=DEFAULT_MAP,version=0,saved?:Draft["saved"]):Draft=>({phase:"draft",mapId,version,picks:[null,null],saved});
export function validLineup(side:number,l:unknown):l is Lineup{
  if(!l||typeof l!=="object")return false;
  const {starters,bench}=l as Lineup;
  if(!Array.isArray(starters)||!Array.isArray(bench)||starters.length!==3||bench.length!==2)return false;
  const ids=[...starters,...bench];
  const builds=(l as Lineup).builds;
  return new Set(ids).size===5&&ids.every(id=>pools[side]?.includes(id))&&
    (builds===undefined||!!builds&&typeof builds==="object"&&!Array.isArray(builds)&&Object.entries(builds).every(([id,b])=>String(Number(id))===id&&ids.includes(Number(id))&&validBuild(Number(id),b)));
}
export function lockDraft(d:Draft,side:number,lineup:unknown){
  if(!validLineup(side,lineup)||d.picks[side-1])throw Error("阵容无效或已锁定");
  const next=structuredClone(d);next.picks[side-1]=structuredClone(lineup);next.version++;
  const [a,b]=next.picks;
  return a&&b?{...fresh(d.mapId,[a,b]),version:next.version,practiceBuilds:[{...d.saved?.[0],...a.builds},{...d.saved?.[1],...b.builds}]}:next;
}
export function draftView(d:Draft,side:number){return {phase:d.phase,mapId:d.mapId,version:d.version,side,pool:pools[side],lineup:d.picks[side-1],savedBuilds:d.saved?.[side-1]??{},opponentReady:!!d.picks[2-side]}}
export function botLineup(side:number,level=2):Lineup{
  const ids=[...pools[side]];for(let i=ids.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
  return {starters:ids.slice(0,3),bench:ids.slice(3,5),...(level>2?{builds:Object.fromEntries(ids.slice(0,5).filter(id=>id!==8).map(id=>[id,{...defaultBuild(id),level:Math.min(8,level),route:level>=4?(Math.random()<.5?0:1):null}]))}:{})};
}

export function savedBuilds(s:ReturnType<typeof fresh>):Draft["saved"]{return [1,2].map(side=>({...s.practiceBuilds?.[side-1],...Object.fromEntries(s.units.filter(u=>u.side===side&&validBuild(u.id,u.build)).map(u=>[u.id,u.build]))})) as Draft["saved"]}
