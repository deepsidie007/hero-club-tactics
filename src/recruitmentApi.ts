import {randomInt,randomUUID} from "node:crypto";
import type {Request,Response} from "express";
import type pg from "pg";
import {createRecruit,advanceExpired,applyRecruit,availableHeroes,type Recruit,type Side} from "./recruitment.js";
import {fingerprint} from "./economy.js";
export const recruitSchema=`
CREATE TABLE IF NOT EXISTS recruitment_trials(world_id uuid PRIMARY KEY REFERENCES worlds(id), ready uuid[] NOT NULL DEFAULT '{}', state jsonb);
CREATE TABLE IF NOT EXISTS recruitment_requests(club_id uuid REFERENCES clubs(id), request_id uuid, fingerprint text NOT NULL, PRIMARY KEY(club_id,request_id));
`;
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
class Rejected extends Error{}
export function recruitApi(db:pg.Pool,user:(q:Request)=>Promise<any>){
return async(q:Request,r:Response)=>{
 const u=await user(q);if(!u)return r.status(401).json({error:"请登录"});
 const world=q.params.id;if(!uuid(world))return r.status(404).json({error:"世界不存在"});
 const c=await db.connect();
 const one=async(sql:string,args:any[]=[]) => (await c.query(sql,args)).rows[0];
 try{
 await c.query("BEGIN");
 if(!await one("SELECT id FROM worlds WHERE id=$1 AND deleted_at IS NULL FOR UPDATE",[world]))throw new Rejected("世界不存在");
 const club=await one("SELECT id,slot FROM clubs WHERE world_id=$1 AND user_id=$2",[world,u.id]);
 if(!club)throw new Rejected("你不属于该世界");
 const clubs=(await c.query("SELECT id,name,slot FROM clubs WHERE world_id=$1 ORDER BY slot",[world])).rows;
 const side=(club.slot-1) as Side;
 await c.query("INSERT INTO recruitment_trials(world_id) VALUES($1) ON CONFLICT DO NOTHING",[world]);
 const row=await one("SELECT ready,state FROM recruitment_trials WHERE world_id=$1",[world]);
 let state:Recruit|null=row.state;const ready:string[]=row.ready;const now=Date.now();
 if(state&&advanceExpired(state,now))await c.query("UPDATE recruitment_trials SET state=$2 WHERE world_id=$1",[world,JSON.stringify(state)]);
 if(q.method==="POST"){
 const b=q.body;
 if(!b||!uuid(b.requestId)||typeof b.action!=="string")throw new Rejected("操作无效");
 const fp=fingerprint(b),prior=await one("SELECT fingerprint FROM recruitment_requests WHERE club_id=$1 AND request_id=$2",[club.id,b.requestId]);
 if(prior){if(prior.fingerprint!==fp)throw new Rejected("请求号冲突");}
 else{
 if(b.action==="joinTrial"){
 if(b.confirm!==true||clubs.length!==2)throw new Rejected("双方均加入世界后才可确认试验");
 if(!ready.includes(club.id))ready.push(club.id);
 if(ready.length===2&&!state)state=createRecruit(8,3,5,randomInt(2) as Side,now);
 }else{
 if(!state)throw new Rejected("等待双方确认试验");
 if(b.version!==state.version)throw new Rejected("状态已更新，请刷新后再操作");
 try{state=applyRecruit(state,side,{...b,...(b.action==="offer"?{offerId:randomUUID()}:b.action==="counter"?{newOfferId:randomUUID()}:{})},now);}catch(e){throw new Rejected(e instanceof Error?e.message:"操作无效");}
 }
 await c.query("UPDATE recruitment_trials SET ready=$2,state=$3 WHERE world_id=$1",[world,ready,state?JSON.stringify(state):null]);
 await c.query("INSERT INTO recruitment_requests(club_id,request_id,fingerprint) VALUES($1,$2,$3)",[club.id,b.requestId,fp]);
 }
 }
 const data=state?{...state,cash:state.cash[side],signed:state.signed.map(h=>h.owner===side?h:{id:h.id,owner:h.owner,price:h.price,played:h.played,level:h.build.level}),pool:availableHeroes(state)}:null;
 await c.query("COMMIT");return r.json({side,clubs,ready:clubs.map(x=>ready.includes(x.id)),state:data,formalLocked:true});
 }catch(e){await c.query("ROLLBACK");if(e instanceof Rejected)return r.status(422).json({error:e.message});throw e;}
 finally{c.release();}
};
}
