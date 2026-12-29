import {randomUUID} from "node:crypto";
import type {Request,Response} from "express";
import type pg from "pg";
import type {Season} from "./season.js";
import {emptyBook,editBook,inspectPlan,validPlanId,type PlanBook,type TacticalHero} from "./tactics366.js";
// New independent private document. Both modes are segregated by key; no wallet/hero migrations.
export const tacticsSchema366=`
CREATE TABLE IF NOT EXISTS club_tactics_366 (
 club_id uuid NOT NULL REFERENCES clubs(id),
 mode text NOT NULL CHECK(mode IN ('trial','permanent')),
 state jsonb NOT NULL,
 PRIMARY KEY(club_id,mode)
);`;
export function tacticsApi366(db:pg.Pool,user:(q:Request)=>Promise<{id:string}|null>,mode:"trial"|"permanent"){
 const table=mode==="permanent"?"formal_seasons_315":"season_trials_314";
 return async(q:Request,r:Response)=>{
  const u=await user(q);if(!u)return r.status(401).json({error:"请登录"});
  const world=q.params.id;if(!validPlanId(world))return r.status(404).json({error:"世界不存在"});
  const c=await db.connect(),one=async(sql:string,args:unknown[]) => (await c.query(sql,args)).rows[0];
  try{
   await c.query(q.method==="POST"?"BEGIN":"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
   const w=await one("SELECT id FROM worlds WHERE id=$1 AND deleted_at IS NULL"+(q.method==="POST"?" FOR UPDATE":""),[world]);
   const club=w?await one("SELECT id,slot FROM clubs WHERE world_id=$1 AND user_id=$2",[world,u.id]):null;
   if(!club){await c.query("ROLLBACK");return r.status(404).json({error:"世界不存在或无权访问"});}
   const season:Season|undefined=(await one(`SELECT state FROM ${table} WHERE world_id=$1`,[world]))?.state;
   const own:TacticalHero[]=(season?.recruit?.signed??[]).filter(h=>h.owner===club.slot-1).map(h=>({id:h.id,build:h.build}));
   let book:PlanBook=(await one("SELECT state FROM club_tactics_366 WHERE club_id=$1 AND mode=$2",[club.id,mode]))?.state??emptyBook();
   if(q.method==="POST"){
    try{book=editBook(book,q.body,own,Date.now(),randomUUID)}catch(e){await c.query("ROLLBACK");return r.status(422).json({error:(e as Error).message});}
    await c.query("INSERT INTO club_tactics_366(club_id,mode,state) VALUES($1,$2,$3) ON CONFLICT(club_id,mode) DO UPDATE SET state=EXCLUDED.state",[club.id,mode,JSON.stringify(book)]);
   }
   await c.query("COMMIT");return r.json({mode,version:book.version,plans:book.plans.map(p=>({...p,status:inspectPlan(p,own)})),owned:own});
  }catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}
 };
}
