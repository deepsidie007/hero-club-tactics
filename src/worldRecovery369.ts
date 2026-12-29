import type {Request,Response} from "express";
import type pg from "pg";
import {deletionDecision} from "./worldDeletion335.js";
export const recoverySchema369=`
ALTER TABLE worlds ADD COLUMN IF NOT EXISTS lifecycle_revision integer NOT NULL DEFAULT 0 CHECK(lifecycle_revision>=0);
CREATE TABLE IF NOT EXISTS world_restore_votes_369(
 world_id uuid NOT NULL, user_id uuid NOT NULL, revision integer NOT NULL CHECK(revision>=0), expires_at timestamptz NOT NULL,
 PRIMARY KEY(world_id,user_id), FOREIGN KEY(world_id,user_id) REFERENCES clubs(world_id,user_id)
);
`;
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
type User=(q:Request)=>Promise<{id:string}|null>;
export function archivedWorlds369(db:pg.Pool,user:User){
 return async(q:Request,r:Response)=>{
  const u=await user(q);if(!u)return r.status(401).json({error:"请登录"});
  const rows=(await db.query(`SELECT w.id,w.name,c.name AS club,w.deleted_at AS "archivedAt",w.lifecycle_revision AS revision,
   (SELECT count(*)::int FROM clubs x WHERE x.world_id=w.id) AS players,
   EXISTS(SELECT 1 FROM world_restore_votes_369 v WHERE v.world_id=w.id AND v.user_id=c.user_id AND v.revision=w.lifecycle_revision AND v.expires_at>now()) AS "restoreMine",
   EXISTS(SELECT 1 FROM world_restore_votes_369 v WHERE v.world_id=w.id AND v.user_id<>c.user_id AND v.revision=w.lifecycle_revision AND v.expires_at>now()) AS "restoreOther"
   FROM worlds w JOIN clubs c ON c.world_id=w.id WHERE c.user_id=$1 AND w.deleted_at IS NOT NULL ORDER BY w.deleted_at DESC,w.id`,[u.id])).rows;
  return r.json(rows);
 };
}
export function restoreWorld369(db:pg.Pool,user:User){
 return async(q:Request,r:Response)=>{
  const u=await user(q);if(!u)return r.status(401).json({error:"请登录"});
  const id=q.params.id,b=q.body;
  if(!uuid(id))return r.status(404).json({error:"世界不存在"});
  if(!b||!["confirm","cancel"].includes(b.action)||!Number.isSafeInteger(b.revision)||b.revision<0)return r.status(400).json({error:"无效恢复请求"});
  const c=await db.connect();
  try{
   await c.query("BEGIN");
   const w=(await c.query("SELECT id,name,deleted_at,lifecycle_revision FROM worlds WHERE id=$1 FOR UPDATE",[id])).rows[0];
   const members=w?(await c.query("SELECT user_id FROM clubs WHERE world_id=$1",[id])).rows:[];
   const fail=async(status:number,error:string)=>{await c.query("ROLLBACK");return r.status(status).json({error})};
   if(!w||!members.some(m=>m.user_id===u.id))return await fail(404,"世界不存在或无权操作");
   if(b.action==="confirm"&&(b.name!==w.name||b.players!==members.length))return await fail(409,"世界名称或成员已变化，请重新确认");
   // A lost successful response can be retried; old requests must never affect a later archive.
   if(!w.deleted_at&&b.action==="confirm"&&w.lifecycle_revision===b.revision+1){await c.query("COMMIT");return r.json({status:"restored",revision:w.lifecycle_revision});}
   if(!w.deleted_at||b.revision!==w.lifecycle_revision)return await fail(409,"封存状态已更新，请刷新列表");
   if(b.action==="cancel"){
    await c.query("DELETE FROM world_restore_votes_369 WHERE world_id=$1 AND user_id=$2 AND revision=$3",[id,u.id,b.revision]);
    await c.query("COMMIT");return r.json({status:"cancelled"});
   }
   await c.query("INSERT INTO world_restore_votes_369(world_id,user_id,revision,expires_at) VALUES($1,$2,$3,now()+interval '24 hours') ON CONFLICT(world_id,user_id) DO UPDATE SET revision=EXCLUDED.revision,expires_at=EXCLUDED.expires_at",[id,u.id,b.revision]);
   const votes=(await c.query("SELECT count(*)::int AS n FROM world_restore_votes_369 WHERE world_id=$1 AND revision=$2 AND expires_at>now()",[id,b.revision])).rows[0].n;
   const status=deletionDecision(members.length,votes)==="deleted"?"restored":"pending";
   if(status==="restored"){
    await c.query("UPDATE worlds SET deleted_at=NULL,lifecycle_revision=lifecycle_revision+1 WHERE id=$1",[id]);
    await c.query("DELETE FROM world_restore_votes_369 WHERE world_id=$1",[id]);
    await c.query("DELETE FROM world_delete_votes_335 WHERE world_id=$1",[id]);
   }
   await c.query("COMMIT");return r.json({status,votes,players:members.length,revision:b.revision+(status==="restored"?1:0)});
  }catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}
 };
}
