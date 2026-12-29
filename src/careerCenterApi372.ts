import type {Request,Response} from "express";
import type pg from "pg";
import {formalEnabled} from "./formalAssets.js";
import {careerCenter372} from "./careerCenter372.js";
export function careerCenterApi372(db:pg.Pool,user:(q:Request)=>Promise<any>){
 return async(q:Request,r:Response)=>{
  const u=await user(q);if(!u)return r.status(401).json({error:"请登录"});
  if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(q.params.id))return r.status(404).json({error:"世界不存在"});
  const mode=q.query.mode;if(mode!=="trial"&&mode!=="permanent")return r.status(400).json({error:"数据中心模式无效"});
  const table=mode==="trial"?"season_trials_314":"formal_seasons_315";
  // One member-scoped SELECT, no state initialization / settlement / asset changes.
  const result=await db.query(`SELECT c.slot,c.name AS club,w.name AS world,s.state,
   (SELECT jsonb_agg(jsonb_build_object('slot',a.slot,'name',a.name) ORDER BY a.slot) FROM clubs a WHERE a.world_id=w.id) AS clubs
   FROM worlds w JOIN clubs c ON c.world_id=w.id LEFT JOIN ${table} s ON s.world_id=w.id
   WHERE w.id=$1 AND c.user_id=$2 AND w.deleted_at IS NULL`,[q.params.id,u.id]);
  const row=result.rows[0];if(!row)return r.status(404).json({error:"世界不存在或你不属于该世界"});
  return r.json({...careerCenter372(row.state,row.slot===2?1:0,mode,formalEnabled()),club:row.club,world:row.world,clubs:row.clubs});
 };
}
