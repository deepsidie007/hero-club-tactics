import {readReleaseAudit374,releaseAudit374} from "./releaseAudit374.js";
import {identityLook} from "./identity368.js";
import {requireBattleScope} from "./battleSync356.js";
import {loadFacilityBenefits} from "./facilityBenefitsDb354.js";
import {noBenefits,type FacilityBenefits} from "./facilityBenefits354.js";
import {experienceOf,XP_PER_MATCH,XP_THRESHOLDS} from "./experience352.js";
import {lockedHeroes351} from "./bundleTrade351.js";
import {offeredBy} from "./trade.js";
import type {Request,Response} from "express";
import type pg from "pg";
import {randomInt,randomUUID} from "node:crypto";
import {initialSeason,applySeason,seasonView,type Season} from "./season.js";
import {advanceExpired,availableHeroes,feasible,type Side} from "./recruitment.js";
import {view} from "./hex.js";
import {fingerprint} from "./economy.js";
import {formalEnabled,loadBalances,hydrateWallet,persistAssets,equipOwned,verifyGear} from "./formalAssets.js";
import {prepareFormalEconomy,rotateFormalShop} from "./economyApi.js";
export const seasonSchema=`
CREATE TABLE IF NOT EXISTS season_trials_314(world_id uuid PRIMARY KEY REFERENCES worlds(id), state jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS season_trial_requests_314(club_id uuid NOT NULL REFERENCES clubs(id),request_id uuid NOT NULL,fingerprint text NOT NULL,PRIMARY KEY(club_id,request_id));
CREATE TABLE IF NOT EXISTS season_trial_events_314(world_id uuid NOT NULL REFERENCES worlds(id), season integer NOT NULL, fixture integer NOT NULL, revision integer NOT NULL, side integer NOT NULL, command text NOT NULL, target integer NOT NULL, snapshot jsonb NOT NULL, PRIMARY KEY(world_id,season,fixture,revision));
`;
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
class Reject extends Error{}
export function seasonApi(db:pg.Pool,user:(q:Request)=>Promise<any>,kind:"season"|"recruit"|"battle"|"replay",formal=false){
 const states=formal?"formal_seasons_315":"season_trials_314",requests=formal?"formal_requests_315":"season_trial_requests_314",events=formal?"formal_events_315":"season_trial_events_314";
 return async(q:Request,r:Response)=>{
 if(formal&&kind!=="recruit"&&!formalEnabled())return r.status(403).json({error:"正式赛事仍在验收，暂未开放"});
 const u=await user(q);if(!u)return r.status(401).json({error:"请登录"});
 if(!uuid(q.params.id))return r.status(404).json({error:"世界不存在"});
 const world=q.params.id;
 // Active battlefield reads are MVCC snapshots, not world-locking mutations.
 // Match identity AND revision before omitting a side-filtered snapshot.
 if(kind==="battle"&&q.method==="GET"){
  const known=(v:unknown)=>typeof v==="string"&&/^\d+$/.test(v)&&Number.isSafeInteger(Number(v))?String(Number(v)):null;
  const keys=[known(q.query.knownSeason),known(q.query.knownFixture),known(q.query.knownVersion)];
  const row=(await db.query(`SELECT cl.slot,st.state->>'number' AS season,
   st.state#>>'{current,fixture}' AS fixture,st.state#>>'{current,phase}' AS phase,
   st.state#>>'{current,battle,version}' AS version,
   CASE WHEN cl.slot IS NOT NULL AND st.state#>>'{current,phase}'='battle'
    AND NOT COALESCE(st.state->>'number'=$3 AND st.state#>>'{current,fixture}'=$4 AND st.state#>>'{current,battle,version}'=$5,false)
    THEN st.state#>'{current,battle}' END AS battle
   FROM worlds w LEFT JOIN clubs cl ON cl.world_id=w.id AND cl.user_id=$2
   LEFT JOIN ${states} st ON st.world_id=w.id WHERE w.id=$1 AND w.deleted_at IS NULL`,[world,u.id,...keys])).rows[0];
  if(!row)return r.status(422).json({error:"世界不存在"});
  if(row.slot!==1&&row.slot!==2)return r.status(422).json({error:"你不属于该世界"});
  const identity={seasonNumber:Number(row.season),fixtureId:Number(row.fixture)},revision=Number(row.version);
  if(row.phase==="battle"&&row.season!==null&&row.fixture!==null&&row.version!==null&&Number.isSafeInteger(identity.seasonNumber)&&Number.isSafeInteger(identity.fixtureId)&&Number.isSafeInteger(revision)){
   if(keys[0]===row.season&&keys[1]===row.fixture&&keys[2]===row.version)return r.json({unchanged:true,...identity,version:revision});
   if(row.battle?.units)return r.json({...view(row.battle,row.slot),...identity});
  }
  // Initialization, settlement, non-live or legacy states retain the transactional path.
 }
 const c=await db.connect(),one=async(sql:string,args:any[]=[]) => (await c.query(sql,args)).rows[0];
 try{
  await c.query("BEGIN");
  if(!await one("SELECT id FROM worlds WHERE id=$1 AND deleted_at IS NULL FOR UPDATE",[world]))throw new Reject("世界不存在");
  const club=await one("SELECT id,slot FROM clubs WHERE world_id=$1 AND user_id=$2",[world,u.id]);if(!club)throw new Reject("你不属于该世界");
  const clubs=(await c.query("SELECT c.id,c.name,c.slot,i.state AS identity_state FROM clubs c LEFT JOIN club_identity_368 i ON i.club_id=c.id WHERE c.world_id=$1 ORDER BY c.slot",[world])).rows.map(({identity_state,...c})=>({...c,identity:identityLook(identity_state)})),side=(club.slot-1) as Side;
  await c.query(`INSERT INTO ${states}(world_id,state) VALUES($1,$2) ON CONFLICT DO NOTHING`,[world,JSON.stringify(initialSeason())]);
  let s:Season=(await one(`SELECT state FROM ${states} WHERE world_id=$1`,[world])).state;
  const now=Date.now();
  if(formal)await prepareFormalEconomy(c,world,clubs);
  const balances=formal?await loadBalances(c,clubs):null;
  if(balances)hydrateWallet(s,balances);
  const benefits:[FacilityBenefits,FacilityBenefits]=[noBenefits,noBenefits];if(formal)for(const cl of clubs)benefits[cl.slot-1 as Side]=await loadFacilityBenefits(c,cl.id);
  const bundleLocks=formal?await lockedHeroes351(c,world):[];
  const before=structuredClone(s);let persisted=false;
  if(s.recruit&&!s.current&&advanceExpired(s.recruit,now)){s.version++;}
  if(kind==="replay"){
   if(q.method!=="GET")throw new Reject("录像只读");
   const season=Number(q.query.season),fixture=Number(q.query.fixture),revision=Number(q.query.revision??0);
   if(![season,fixture,revision].every(Number.isSafeInteger)||season<1||fixture<1||fixture>11||revision<0)throw new Reject("录像编号无效");
   const fixtures=season===s.number?s.fixtures:s.archive.find(a=>a.number===season)?.fixtures;
   if(!fixtures?.some(f=>f.id===fixture&&f.result!==undefined))throw new Reject("仅能查看已结算赛事");
   const last=await one(`SELECT max(revision)::int AS revision FROM ${events} WHERE world_id=$1 AND season=$2 AND fixture=$3`,[world,season,fixture]);
   const row=await one(`SELECT revision,side,command,snapshot FROM ${events} WHERE world_id=$1 AND season=$2 AND fixture=$3 AND revision=$4`,[world,season,fixture,revision]);
   if(!row||!row.snapshot?.units)throw new Reject("录像片段尚不可用");
   if(s.version!==before.version){if(balances)await persistAssets(c,world,clubs,before,s,balances,"到期处理");await c.query(`UPDATE ${states} SET state=$2 WHERE world_id=$1`,[world,JSON.stringify(s)]);}
   await c.query("COMMIT");return r.json({revision,maxRevision:last.revision,command:row.side===side+1?row.command:"对方行动",battle:view(row.snapshot,side+1)});
  }
  if(q.method==="POST"){
    const b=q.body;
    if(!b||typeof b.action!=="string"||clubs.length!==2)throw new Reject("需要两家俱乐部");
    // Practice renderer's start request is read-only on season route.
    if(!(kind==="battle"&&b.action==="start")){
      if(!uuid(b.requestId))throw new Reject("操作编号无效");
      const fp=fingerprint({...b,kind}),prior=await one(`SELECT fingerprint FROM ${requests} WHERE club_id=$1 AND request_id=$2`,[club.id,b.requestId]);
      if(prior){if(prior.fingerprint!==fp)throw new Reject("操作编号冲突");}
      else{
       const old=structuredClone(s);
       let command:any=b;
       if(kind==="recruit"){if(b.action==="joinTrial"){if(b.confirm!==true)throw new Reject("需双方明确确认");command={action:"joinTrial"};}else command={action:"recruit",recruitVersion:b.version,command:{...b,...(b.action==="offer"?{offerId:randomUUID()}:b.action==="counter"?{newOfferId:randomUUID()}:{})}};}
       else if(kind==="battle"){try{requireBattleScope(b,s.number,s.current?.fixture)}catch(e){throw new Reject((e as Error).message)};command={action:"battle",battleVersion:b.version,command:b.action,target:b.target??0,movePath:b.movePath};}
       else if(!["openSeason","cancelOpenSeason","prepare","ban","lineup","deploy"].includes(b.action)||b.version!==s.version)throw new Reject("操作无效或状态已刷新");
       try{
        if(formal&&kind==="recruit"&&["equip","train"].includes(b.action)&&bundleLocks.includes(b.hero))throw Error("英雄已被组合报价锁定");
        if(formal&&kind==="recruit"&&b.action==="equip"){
         if(b.version!==s.recruit?.version)throw Error("选秀状态已更新");
         await equipOwned(c,world,clubs,s,side,b.hero,b.slots);
        }else{
         if(formal&&kind==="season"&&b.action==="openSeason"){
          if(b.confirm!==true)throw Error("请明确确认使用永久资产开启正式赛季");
          const audit=await readReleaseAudit374(c,world);
          if(!audit||releaseAudit374(audit,formalEnabled()).blocked)throw Error("永久存档一致性检查未通过，请在俱乐部总部检查存档；本次开赛未提交");
         }
         if(formal&&(b.action==="prepare"||kind==="recruit"&&b.action==="accept"))await verifyGear(c,world,clubs,s);
         s=applySeason(s,side,command,now,randomInt,formal,benefits);
         if(formal&&kind==="recruit"&&["offer","counter","accept"].includes(b.action)){
          if(s.recruit?.signed.some(h=>bundleLocks.includes(h.id)&&old.recruit?.signed.find(v=>v.id===h.id)?.owner!==h.owner))throw Error("英雄已被组合报价锁定");
          if(s.recruit?.offers.some(o=>o.state==="open"&&!old.recruit?.offers.some(v=>v.id===o.id)&&bundleLocks.includes((offeredBy(o)===o.seller?o.hero:o.requestedHero)??-1)))throw Error("英雄已被组合报价锁定");
         }
         if(balances&&!old.recruit&&s.recruit){hydrateWallet(s,balances);if(!feasible([0,0],s.recruit.draft,12,5,7))throw Error("已有选秀钱包无法完成合法分配");}
        }
        if(balances){await persistAssets(c,world,clubs,before,s,balances,b.action);persisted=true;
         const count=s.fixtures.filter(f=>!f.extra&&f.result!==undefined).length;
         if(count>0&&count%3===0&&count>before.fixtures.filter(f=>!f.extra&&f.result!==undefined).length)await rotateFormalShop(c,world,clubs,count===3);
        }
       }catch(e){if(e instanceof Error&&"code" in e)throw e;throw new Reject((e as Error).message);}
       if(s.current?.battle&&!old.current?.battle)await c.query(`INSERT INTO ${events} VALUES($1,$2,$3,0,0,'start',0,$4)`,[world,s.number,s.current.fixture,JSON.stringify(s.current.battle)]);
       if(kind==="battle"&&old.current?.battle){
        // Persist server-authoritative state for replay; no client result input.
        const final=s.current?.battle??s.lastBattle;
        const event=final??{...s.fixtures.find(f=>f.id===old.current!.fixture),finished:true};
        await c.query(`INSERT INTO ${events} VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,[world,s.number,old.current.fixture,old.current.battle.version+1,side+1,b.action,b.target??0,JSON.stringify(event)]);
       }
       await c.query(`INSERT INTO ${requests} VALUES($1,$2,$3)`,[club.id,b.requestId,fp]);
      }
    }
  }
  if(s.version!==before.version){
   if(balances&&!persisted)await persistAssets(c,world,clubs,before,s,balances,"到期处理");
   await c.query(`UPDATE ${states} SET state=$2 WHERE world_id=$1`,[world,JSON.stringify(s)]);
  }
  const v=seasonView(s,side,kind==="season"||kind==="recruit",formal);
  let result:any={...v,clubs,formalLocked:!formal||!formalEnabled(),formal};
  if(kind==="recruit"){const state=s.recruit;result={side,clubs,career:v.career,ready:s.ready,state:state?{...state,cash:state.cash[side],signed:state.signed.map(h=>h.owner===side?(formal?{...h,experience:experienceOf(h)}:h):{id:h.id,owner:h.owner,price:h.price,played:h.played,level:h.build.level}),pool:availableHeroes(state)}:null,formalLocked:!formal||!formalEnabled(),formal,managementOnly:formal&&!formalEnabled(),facilityBenefits:formal?benefits[side]:undefined,experienceEnabled:formal,experienceRules:formal?{perMatch:XP_PER_MATCH,thresholds:XP_THRESHOLDS}:undefined,bundleLocks,availableCash:formal&&balances?((state?Math.round(state.cash[side]*100):balances.cash[side])-balances.held[side])/100:state?.cash[side]??null,locked:!!s.current};}
  if(kind==="battle"){result=v.current?.battle?{...v.current.battle,seasonNumber:s.number,fixtureId:s.current!.fixture}:null;if(!result){const last=[...s.fixtures].reverse().find(f=>f.result!==undefined);if(last)result={phase:"finished",seasonNumber:s.number,fixtureId:last.id,fixture:last.id,winner:last.result,report:last.report,xpAwards:last.xpAwards,facilityRewards:last.facilityRewards,version:1000000+s.version};}}
  await c.query("COMMIT");return r.json(result);
 }catch(e){await c.query("ROLLBACK");if(e instanceof Reject)return r.status(422).json({error:e.message});throw e;}finally{c.release();}
 };
}
