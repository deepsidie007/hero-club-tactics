import type pg from 'pg';
import type {Request,Response} from 'express';
import {facilities} from './clubFacilities.js';
import {validFacility,validLevel} from './facilityTrial344.js';
import {permanentFacilitySnapshot,permanentUpgrade} from './facility353.js';
import {cents,money} from './economyClient.js';
export const permanentFacilitySchema=`
CREATE TABLE IF NOT EXISTS facility_levels_353(
 club_id uuid NOT NULL REFERENCES clubs(id), facility text NOT NULL CHECK(facility IN ('hall','training','forge','academy','healing','honors')),
 level smallint NOT NULL CHECK(level BETWEEN 2 AND 4), PRIMARY KEY(club_id,facility)
);
CREATE TABLE IF NOT EXISTS facility_upgrades_353(
 club_id uuid NOT NULL REFERENCES clubs(id), request_id uuid NOT NULL, facility text NOT NULL CHECK(facility IN ('hall','training','forge','academy','healing','honors')),
 from_level smallint NOT NULL CHECK(from_level BETWEEN 1 AND 3),
 cost integer NOT NULL CHECK((from_level=1 AND cost=50) OR (from_level=2 AND cost=100) OR (from_level=3 AND cost=200)),
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(club_id,request_id), UNIQUE(club_id,facility,from_level)
);
`;
export const permanentFacilityColumns=`
 COALESCE((SELECT jsonb_object_agg(l.facility,l.level) FROM facility_levels_353 l WHERE l.club_id=c.id),'{}'::jsonb) AS permanent_facility_levels,
 COALESCE((SELECT jsonb_agg(jsonb_build_object('facility',u.facility,'from',u.from_level,'to',u.from_level+1,'cost',u.cost,'at',u.created_at) ORDER BY u.created_at DESC,u.facility,u.from_level DESC) FROM facility_upgrades_353 u WHERE u.club_id=c.id),'[]'::jsonb) AS permanent_facility_history`;
const select=`SELECT c.id,wa.operating,
 (SELECT COALESCE(sum(a.high),0) FROM economy_auctions a WHERE a.world_id=w.id AND a.leader_id=c.id AND a.state='open') +
 (SELECT COALESCE(sum(d.give_gold),0) FROM economy_deals_351 d WHERE d.world_id=w.id AND d.proposer_id=c.id AND d.state='open' AND d.closes_at>now()) AS frozen,
 ${permanentFacilityColumns}
 FROM worlds w JOIN clubs c ON c.world_id=w.id JOIN wallets wa ON wa.club_id=c.id WHERE w.id=$1 AND c.user_id=$2 AND w.deleted_at IS NULL`;
const state=(r:any)=>permanentFacilitySnapshot(r.permanent_facility_levels??{},r.permanent_facility_history??[],cents(r.operating),Number(r.frozen));
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
export function permanentFacilityApi(db:pg.Pool,user:(q:Request)=>Promise<any>){
 return async(q:Request,r:Response)=>{
  const u=await user(q);if(!u)return r.status(401).json({error:'请登录'});
  const world=q.params.id;if(!uuid(world))return r.status(404).json({error:'世界不存在'});
  const args=[world,u.id];
  if(q.method==='GET'){const row=(await db.query(select,args)).rows[0];return row?r.json(state(row)):r.status(404).json({error:'世界不存在或无权操作'});}
  const b=q.body;
  if(!b||b.action!=='upgrade'||b.confirm!==true||!uuid(b.requestId)||!validFacility(b.facility)||!validLevel(b.expectedLevel))return r.status(400).json({error:'无效或未确认正式建设请求'});
  const c=await db.connect();
  try{
   await c.query('BEGIN');
   const w=(await c.query('SELECT id FROM worlds WHERE id=$1 AND deleted_at IS NULL FOR UPDATE',[world])).rows[0];
   let row=w?(await c.query(select,args)).rows[0]:null;
   const fail=async(n:number,error:string)=>{await c.query('ROLLBACK');return r.status(n).json({error})};
   if(!row)return await fail(404,'世界不存在或无权操作');
   // Serialize against all wallet-changing paths, even if a future writer uses only the wallet lock.
   await c.query('SELECT operating FROM wallets WHERE club_id=$1 FOR UPDATE',[row.id]);
   row=(await c.query(select,args)).rows[0];if(!row)return await fail(404,'世界不存在或无权操作');
   const previous=(await c.query('SELECT facility,from_level FROM facility_upgrades_353 WHERE club_id=$1 AND request_id=$2',[row.id,b.requestId])).rows[0];
   if(previous){if(previous.facility!==b.facility||Number(previous.from_level)!==b.expectedLevel)return await fail(409,'请求号已被其他操作使用');await c.query('COMMIT');return r.json(state(row))}
   const decision=permanentUpgrade(state(row),b.facility,b.expectedLevel);
   if(!decision.ok)return await fail(409,decision.error);
   await c.query('UPDATE wallets SET operating=$2 WHERE club_id=$1',[row.id,money(decision.balance)]);
   await c.query('INSERT INTO facility_levels_353(club_id,facility,level) VALUES($1,$2,$3) ON CONFLICT(club_id,facility) DO UPDATE SET level=EXCLUDED.level',[row.id,b.facility,decision.to]);
   await c.query('INSERT INTO facility_upgrades_353(club_id,request_id,facility,from_level,cost) VALUES($1,$2,$3,$4,$5)',[row.id,b.requestId,b.facility,decision.from,decision.cost]);
   await c.query('INSERT INTO economy_ledger(world_id,club_id,action,detail,amount,balance) VALUES($1,$2,$3,$4,$5,$6)',[world,row.id,'建筑升级',facilities.find(x=>x.id===b.facility)!.name+' Lv.'+decision.from+' → Lv.'+decision.to,-decision.cost*100,decision.balance]);
   const next=(await c.query(select,args)).rows[0];if(!next)throw Error('正式建设状态缺失');
   await c.query('COMMIT');return r.json(state(next));
  }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
 };
}
