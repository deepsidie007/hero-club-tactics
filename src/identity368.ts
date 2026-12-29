// Cosmetic identity only; no combat, equipment, wallet or reward effect.
import type {Season} from "./season.js";
export const themes368={default:{label:"原阵营",color:"#7a9baa",light:"#e7cc8b"},azure:{label:"苍蓝",color:"#315f91",light:"#9fd6f0"},crimson:{label:"绯红",color:"#953e4a",light:"#f6b1a0"},jade:{label:"翡翠",color:"#316b56",light:"#9fe1b9"},royal:{label:"紫曜",color:"#634a88",light:"#dcb9ef"},gold:{label:"琥珀",color:"#8a6733",light:"#fbe1a2"},steel:{label:"银灰",color:"#596574",light:"#d3dce7"}} as const;
export const emblems368={default:{label:"原队徽",art:"flag"},weapon:{label:"利刃",art:"weapon"},helmet:{label:"守卫",art:"helmet"},flag:{label:"战旗",art:"flag"},charm:{label:"星辉",art:"charm"},forge:{label:"铸锤",art:"forge"},trophy:{label:"荣耀",art:"trophy"}} as const;
export type Theme368=keyof typeof themes368;
export type Emblem368=keyof typeof emblems368;
export type IdentityLook={theme:Theme368;emblem:Emblem368};
export type HonorMode="trial"|"formal";
export type Identity368=IdentityLook&{version:number;numbers:Record<HonorMode,Record<number,number>>};
export const defaultIdentity368=():Identity368=>({version:0,theme:"default",emblem:"default",numbers:{trial:{},formal:{}}});
const has=(o:object,k:unknown):k is string=>typeof k==="string"&&Object.hasOwn(o,k);
export function identityLook(o:any):IdentityLook{return {theme:has(themes368,o?.theme)?o.theme:"default",emblem:has(emblems368,o?.emblem)?o.emblem:"default"};}
export function validClubName(v:unknown):v is string{return typeof v==="string"&&v.trim().length>=1&&v.trim().length<=40&&!/[\p{Cc}\p{Cf}]/u.test(v);}
export const heroId368=(id:unknown):id is number=>typeof id==="number"&&Number.isInteger(id)&&id>=0&&id<=12&&id!==8;
type Champion={season:number;honor:"champion"|"shared"|"runnerUp";points:number;wins:number};
type HeroHonor={id:number;matches:number;wins:number;draws:number;losses:number;extra:number;titles:number[];reportMatches:number;damage:number;healing:number;kills:number;scoring:number};
type Holder={hero:number;season:number;fixture:number};
type Record368={metric:"damage"|"healing"|"kills"|"scoring";value:number;holders:Holder[]};
export function honorSummary(s:Season|null|undefined,side:0|1){
 const trophies:Champion[]=[],heroes=new Map<number,HeroHonor>(),records:Record368[]=(["damage","healing","kills","scoring"] as const).map(metric=>({metric,value:0,holders:[]}));
 let matches=0,wins=0,draws=0,losses=0,extra=0,reportMatches=0;
 const seasons=new Map<number,Season["fixtures"]>();
 const completed=new Map<number,Champion>();
 for(const a of s?.archive??[]){if(seasons.has(a.number))continue;seasons.set(a.number,a.fixtures);const h:Champion={season:a.number,honor:a.champion===0?"shared":a.champion===side+1?"champion":"runnerUp",points:a.points[side],wins:a.wins[side]};completed.set(a.number,h);trophies.push(h);}
 if(s&&!seasons.has(s.number))seasons.set(s.number,s.fixtures);
 for(const [season,fixtures] of seasons){
  const seen=new Set<number>();
  for(const f of fixtures){if(f.result===undefined||seen.has(f.id))continue;seen.add(f.id);
   if(f.extra)extra++;else{matches++;if(f.result===0)draws++;else if(f.result===side+1)wins++;else losses++;}
   const ids=new Set((f.participants?.[side]??[]).filter(heroId368)),complete=f.report?.fromRevision===0;
   if(complete)reportMatches++;
   for(const id of ids){
    let h=heroes.get(id);if(!h){h={id,matches:0,wins:0,draws:0,losses:0,extra:0,titles:[],reportMatches:0,damage:0,healing:0,kills:0,scoring:0};heroes.set(id,h);}
    if(f.extra)h.extra++;else{h.matches++;if(f.result===0)h.draws++;else if(f.result===side+1)h.wins++;else h.losses++;}
    const title=completed.get(season);if(title&&title.honor!=="runnerUp"&&!h.titles.includes(season))h.titles.push(season);
    const row=complete?f.report?.heroes.find(r=>r.id===id&&r.side===side+1):undefined;if(!row)continue;
    h.reportMatches++;h.damage+=row.damage;h.healing+=row.healing;h.kills+=row.kills;h.scoring+=row.scoringRounds;
    for(const r of records){const n=r.metric==="scoring"?row.scoringRounds:row[r.metric];if(n<=0||n<r.value)continue;if(n>r.value){r.value=n;r.holders=[];}r.holders.push({hero:id,season,fixture:f.id});}
   }
  }
 }
 return {trophies:trophies.sort((a,b)=>b.season-a.season),heroes:[...heroes.values()].map(h=>({...h,titles:h.titles.sort((a,b)=>b-a)})).sort((a,b)=>b.titles.length-a.titles.length||b.wins-a.wins||b.matches-a.matches||a.id-b.id),records,totals:{matches,wins,draws,losses,extra,reportMatches}};
}
export type HonorSummary=ReturnType<typeof honorSummary>;
export function editIdentity368(state:Identity368,name:string,body:any,history:Record<HonorMode,HonorSummary|null>){
 if(!body||body.version!==state.version)throw Error("资料版本已更新，请刷新后重试");
 const next=structuredClone(state);
 if(body.action==="identity"){
  if(!validClubName(body.name)||!has(themes368,body.theme)||!has(emblems368,body.emblem))throw Error("名称、主题或队徽无效");
  name=body.name.trim();next.theme=body.theme;next.emblem=body.emblem;
 }else if(body.action==="number"){
  const mode:HonorMode=body.mode;
  if(mode!=="trial"&&mode!=="formal"||!history[mode])throw Error("此赛事荣誉暂未开放");
  if(!heroId368(body.hero))throw Error("英雄编号无效");
  if(body.number===null){delete next.numbers[mode][body.hero];}
  else{
   if(!Number.isInteger(body.number)||body.number<1||body.number>99)throw Error("纪念号码须为 1–99 的整数");
   if(!history[mode]!.heroes.some(h=>h.id===body.hero))throw Error("该英雄暂无本俱乐部已结算出场履历");
   if(Object.entries(next.numbers[mode]).some(([id,n])=>Number(id)!==body.hero&&n===body.number))throw Error("号码已被本俱乐部其他英雄使用");
   next.numbers[mode][body.hero]=body.number;
  }
 }else throw Error("未知外观操作");
 next.version++;
 return {state:next,name};
}
