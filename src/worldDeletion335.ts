// Recoverable database-level tombstone, no asset rows deleted. Shared worlds require both managers.
import type {Request,Response} from "express";
import type pg from "pg";
export const deletionSchema=`
ALTER TABLE worlds ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE TABLE IF NOT EXISTS world_delete_votes_335(
 world_id uuid NOT NULL, user_id uuid NOT NULL, expires_at timestamptz NOT NULL,
 PRIMARY KEY(world_id,user_id), FOREIGN KEY(world_id,user_id) REFERENCES clubs(world_id,user_id)
);
`;
export function matchesLifecycle(expected:unknown,actual:number){return expected===actual||(expected===undefined&&actual===0);}
export function deletionDecision(players:number,votes:number){
 if(players!==1&&players!==2)throw Error("世界成员异常");
 return votes>=players?"deleted":"pending";
}
export function deleteWorldApi(db:pg.Pool,user:(q:Request)=>Promise<{id:string}|null>){
 return async(q:Request,r:Response)=>{
  const u=await user(q);if(!u)return r.status(401).json({error:"请登录"});
  const id=q.params.id,b=q.body;
  if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))return r.status(404).json({error:"世界不存在"});
  if(!b||!["confirm","cancel"].includes(b.action))return r.status(400).json({error:"请求无效"});
  const c=await db.connect();
  try{
   await c.query("BEGIN");
   const w=(await c.query("SELECT id,name,deleted_at,lifecycle_revision FROM worlds WHERE id=$1 FOR UPDATE",[id])).rows[0];
   const members=w?(await c.query("SELECT user_id FROM clubs WHERE world_id=$1",[id])).rows:[];
   if(!w||!members.some(m=>m.user_id===u.id)){await c.query("ROLLBACK");return r.status(404).json({error:"世界不存在或无权操作"});}
   if(w.deleted_at){await c.query("COMMIT");return r.json({status:"deleted"});}
   if(!matchesLifecycle(b.revision,w.lifecycle_revision??0)){await c.query("ROLLBACK");return r.status(409).json({error:"世界封存状态已变化，请刷新后操作"});}
   if(b.action==="cancel"){
    await c.query("DELETE FROM world_delete_votes_335 WHERE world_id=$1 AND user_id=$2",[id,u.id]);
    await c.query("COMMIT");return r.json({status:"cancelled"});
   }
   if(b.name!==w.name||b.players!==members.length){await c.query("ROLLBACK");return r.status(409).json({error:"世界名称或成员已变化，请刷新后重新确认"});}
   await c.query("INSERT INTO world_delete_votes_335(world_id,user_id,expires_at) VALUES($1,$2,now()+interval '24 hours') ON CONFLICT(world_id,user_id) DO UPDATE SET expires_at=EXCLUDED.expires_at",[id,u.id]);
   const votes=(await c.query("SELECT count(*)::int AS n FROM world_delete_votes_335 WHERE world_id=$1 AND expires_at>now()",[id])).rows[0].n;
   const status=deletionDecision(members.length,votes);
   if(status==="deleted"){await c.query("UPDATE worlds SET deleted_at=now(),lifecycle_revision=lifecycle_revision+1 WHERE id=$1 AND deleted_at IS NULL",[id]);await c.query("DELETE FROM world_delete_votes_335 WHERE world_id=$1",[id]);}
   await c.query("COMMIT");return r.json({status,votes,players:members.length});
  }catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}
 };
}
