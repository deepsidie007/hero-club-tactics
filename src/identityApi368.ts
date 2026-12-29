import type {Request,Response} from "express";
import type pg from "pg";
import {formalEnabled} from "./formalAssets.js";
import {defaultIdentity368,identityLook,honorSummary,editIdentity368,type Identity368} from "./identity368.js";
export const identitySchema368=`CREATE TABLE IF NOT EXISTS club_identity_368(
 club_id uuid PRIMARY KEY REFERENCES clubs(id), state jsonb NOT NULL
);`;
export function identityApi368(db:pg.Pool,user:(q:Request)=>Promise<{id:string}|null>,enabled=formalEnabled){
 return async(q:Request,r:Response)=>{
  const u=await user(q);if(!u)return r.status(401).json({error:"请登录"});
  const world=q.params.id;if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(world))return r.status(404).json({error:"世界不存在"});
  const c=await db.connect(),one=async(sql:string,args:unknown[])=> (await c.query(sql,args)).rows[0];
  try{
   await c.query(q.method==="POST"?"BEGIN":"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
   const w=await one("SELECT id FROM worlds WHERE id=$1 AND deleted_at IS NULL"+(q.method==="POST"?" FOR UPDATE":""),[world]);
   const club=w?await one("SELECT id,slot,name FROM clubs WHERE world_id=$1 AND user_id=$2",[world,u.id]):null;
   if(!club){await c.query("ROLLBACK");return r.status(404).json({error:"世界不存在或无权访问"});}
   const unlock=enabled(),side=(club.slot-1) as 0|1;
   const row=await one("SELECT t.state AS trial, f.state AS formal FROM worlds w LEFT JOIN season_trials_314 t ON t.world_id=w.id LEFT JOIN formal_seasons_315 f ON f.world_id=w.id WHERE w.id=$1",[world]);
   const history={trial:honorSummary(row?.trial,side),formal:unlock?honorSummary(row?.formal,side):null};
   let profile:Identity368=(await one("SELECT state FROM club_identity_368 WHERE club_id=$1",[club.id]))?.state??defaultIdentity368(),name=club.name;
   if(q.method==="POST"){
    try{const edited=editIdentity368(profile,name,q.body,history);profile=edited.state;name=edited.name;}catch(e){await c.query("ROLLBACK");return r.status(422).json({error:(e as Error).message});}
    if(name!==club.name)await c.query("UPDATE clubs SET name=$2 WHERE id=$1",[club.id,name]);
    await c.query("INSERT INTO club_identity_368(club_id,state) VALUES($1,$2) ON CONFLICT(club_id) DO UPDATE SET state=EXCLUDED.state",[club.id,JSON.stringify(profile)]);
   }
   const clubs=(await c.query("SELECT c.id,c.name,c.slot,i.state FROM clubs c LEFT JOIN club_identity_368 i ON i.club_id=c.id WHERE c.world_id=$1 ORDER BY c.slot",[world])).rows.map(x=>({slot:x.slot,name:x.id===club.id?name:x.name,identity:identityLook(x.id===club.id?profile:x.state)}));
   await c.query("COMMIT");
   return r.json({slot:club.slot,name,version:profile.version,identity:identityLook(profile),numbers:{trial:profile.numbers.trial,formal:unlock?profile.numbers.formal:{}},honors:history,clubs,formalEnabled:unlock});
  }catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}
 };
}
