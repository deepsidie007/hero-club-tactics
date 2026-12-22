import type {Request,Response} from "express";
import type pg from "pg";
import {randomInt,randomUUID} from "node:crypto";
import {initialSeason,applySeason,seasonView,type Season} from "./season.js";
import {advanceExpired,availableHeroes,type Side} from "./recruitment.js";
import {view} from "./hex.js";
import {fingerprint} from "./economy.js";
export const seasonSchema=`
CREATE TABLE IF NOT EXISTS season_trials_314(world_id uuid PRIMARY KEY REFERENCES worlds(id), state jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS season_trial_requests_314(club_id uuid NOT NULL REFERENCES clubs(id),request_id uuid NOT NULL,fingerprint text NOT NULL,PRIMARY KEY(club_id,request_id));
CREATE TABLE IF NOT EXISTS season_trial_events_314(world_id uuid NOT NULL REFERENCES worlds(id), season integer NOT NULL, fixture integer NOT NULL, revision integer NOT NULL, side integer NOT NULL, command text NOT NULL, target integer NOT NULL, snapshot jsonb NOT NULL, PRIMARY KEY(world_id,season,fixture,revision));
`;
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
class Reject extends Error{}
export function seasonApi(db:pg.Pool,user:(q:Request)=>Promise<any>,kind:"season"|"recruit"|"battle"|"replay"){
 return async(q:Request,r:Response)=>{
 const u=await user(q);if(!u)return r.status(401).json({error:"请登录"});
 if(!uuid(q.params.id))return r.status(404).json({error:"世界不存在"});
 const world=q.params.id,c=await db.connect(),one=async(sql:string,args:any[]=[]) => (await c.query(sql,args)).rows[0];
 try{
  await c.query("BEGIN");
  if(!await one("SELECT id FROM worlds WHERE id=$1 FOR UPDATE",[world]))throw new Reject("世界不存在");
  const club=await one("SELECT id,slot FROM clubs WHERE world_id=$1 AND user_id=$2",[world,u.id]);if(!club)throw new Reject("你不属于该世界");
  const clubs=(await c.query("SELECT id,name,slot FROM clubs WHERE world_id=$1 ORDER BY slot",[world])).rows,side=(club.slot-1) as Side;
  await c.query("INSERT INTO season_trials_314(world_id,state) VALUES($1,$2) ON CONFLICT DO NOTHING",[world,JSON.stringify(initialSeason())]);
  let s:Season=(await one("SELECT state FROM season_trials_314 WHERE world_id=$1",[world])).state;
  const now=Date.now();
  if(s.recruit&&!s.current&&advanceExpired(s.recruit,now)){s.version++;await c.query("UPDATE season_trials_314 SET state=$2 WHERE world_id=$1",[world,JSON.stringify(s)]);}
  if(kind==="replay"){
   if(q.method!=="GET")throw new Reject("录像只读");
   const season=Number(q.query.season),fixture=Number(q.query.fixture),revision=Number(q.query.revision??0);
   if(![season,fixture,revision].every(Number.isSafeInteger)||season<1||fixture<1||fixture>11||revision<0)throw new Reject("录像编号无效");
   const fixtures=season===s.number?s.fixtures:s.archive.find(a=>a.number===season)?.fixtures;
   if(!fixtures?.some(f=>f.id===fixture&&f.result!==undefined))throw new Reject("仅能查看已结算赛事");
   const last=await one("SELECT max(revision)::int AS revision FROM season_trial_events_314 WHERE world_id=$1 AND season=$2 AND fixture=$3",[world,season,fixture]);
   const row=await one("SELECT revision,side,command,snapshot FROM season_trial_events_314 WHERE world_id=$1 AND season=$2 AND fixture=$3 AND revision=$4",[world,season,fixture,revision]);
   if(!row||!row.snapshot?.units)throw new Reject("录像片段尚不可用");
   await c.query("COMMIT");return r.json({revision,maxRevision:last.revision,command:row.side===side+1?row.command:"对方行动",battle:view(row.snapshot,side+1)});
  }
  if(q.method==="POST"){
    const b=q.body;
    if(!b||typeof b.action!=="string"||clubs.length!==2)throw new Reject("需要两家俱乐部");
    // Practice renderer's start request is read-only on season route.
    if(!(kind==="battle"&&b.action==="start")){
      if(!uuid(b.requestId))throw new Reject("操作编号无效");
      const fp=fingerprint({kind,...b}),prior=await one("SELECT fingerprint FROM season_trial_requests_314 WHERE club_id=$1 AND request_id=$2",[club.id,b.requestId]);
      if(prior){if(prior.fingerprint!==fp)throw new Reject("操作编号冲突");}
      else{
       const old=s;
       let command:any=b;
       if(kind==="recruit"){if(b.action==="joinTrial"){if(b.confirm!==true)throw new Reject("需确认测试");command={action:"joinTrial"};}else command={action:"recruit",recruitVersion:b.version,command:{...b,...(b.action==="offer"?{offerId:randomUUID()}:{})}};}
       else if(kind==="battle")command={action:"battle",battleVersion:b.version,command:b.action,target:b.target??0};
       else if(!["openSeason","prepare","ban","lineup","deploy"].includes(b.action)||b.version!==s.version)throw new Reject("操作无效或状态已刷新");
       try{s=applySeason(s,side,command,now,randomInt);}catch(e){throw new Reject((e as Error).message);}
       if(s.current?.battle&&!old.current?.battle)await c.query("INSERT INTO season_trial_events_314 VALUES($1,$2,$3,0,0,'start',0,$4)",[world,s.number,s.current.fixture,JSON.stringify(s.current.battle)]);
       if(kind==="battle"&&old.current?.battle){
        // Persist server-authoritative state for replay; no client result input.
        const final=s.current?.battle??s.lastBattle;
        const event=final??{...s.fixtures.find(f=>f.id===old.current!.fixture),finished:true};
        await c.query("INSERT INTO season_trial_events_314 VALUES($1,$2,$3,$4,$5,$6,$7,$8)",[world,s.number,old.current.fixture,old.current.battle.version+1,side+1,b.action,b.target??0,JSON.stringify(event)]);
       }
       await c.query("UPDATE season_trials_314 SET state=$2 WHERE world_id=$1",[world,JSON.stringify(s)]);
       await c.query("INSERT INTO season_trial_requests_314 VALUES($1,$2,$3)",[club.id,b.requestId,fp]);
      }
    }
  }
  const v=seasonView(s,side);
  let result:any={...v,clubs};
  if(kind==="recruit"){const state=s.recruit;result={side,clubs,ready:s.ready,state:state?{...state,cash:state.cash[side],signed:state.signed.map(h=>h.owner===side?h:{id:h.id,owner:h.owner,price:h.price,played:h.played,level:h.build.level}),pool:availableHeroes(state)}:null,formalLocked:true,locked:!!s.current};}
  if(kind==="battle"){result=v.current?.battle??null;if(!result){const last=[...s.fixtures].reverse().find(f=>f.result!==undefined);if(last)result={phase:"finished",fixture:last.id,winner:last.result,version:1000000+s.version};}}
  await c.query("COMMIT");return r.json(result);
 }catch(e){await c.query("ROLLBACK");if(e instanceof Reject)return r.status(422).json({error:e.message});throw e;}finally{c.release();}
 };
}
