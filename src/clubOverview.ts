import {clubTodos373} from "./operations373.js";
import {seasonJourney370} from "./seasonJourney370.js";
import {identityLook} from "./identity368.js";
import {permanentFacilityColumns} from "./facilityApi353.js";
import {permanentFacilitySnapshot} from "./facility353.js";
import {experienceProgress} from "./experience352.js";
// Single snapshot SELECT; no initialization, expiry settlement, wallet changes or server writes.
import {facilityTrialColumns} from "./facilityTrialApi344.js";
import {facilityTrialSnapshot} from "./facilityTrial344.js";
import type {Request,Response} from "express";
import type pg from "pg";
import {formalEnabled} from "./formalAssets.js";
import {careerView} from "./career.js";
import type {Season} from "./season.js";
import {cents} from "./economyClient.js";
type Side=0|1;
export function seasonOverview(state:Season|null|undefined,side:Side){
 if(!state)return {exists:false,number:1,phase:"未开启",heroes:[],points:0,wins:0,completed:0,champions:0,shared:0,archived:0,cash:null,draft:null};
 const r=state.recruit,c=careerView(state).clubs[side];
 const phase=state.current?"比赛准备/进行中":state.champion!==null?"赛季结束":state.fixtures.length?"赛季进行中":r?.phase==="management"?"待开赛":r?"选秀中":"等待确认";
 return {exists:true,number:state.number,phase,heroes:(r?.signed??[]).filter(h=>h.owner===side).map(h=>({id:h.id,level:h.build.level})),points:state.points[side],wins:state.wins[side],completed:state.fixtures.filter(f=>!f.extra&&f.result!==undefined).length,champions:c.champions,shared:c.shared,archived:c.seasons,cash:r?.cash[side]??null,draft:r?.draft[side]??null};
}
export function clubOverview(row:any,enabled:boolean){
 const side=(row.slot-1) as Side,balance=cents(row.operating),frozen=Number(row.frozen);
 const official=seasonOverview(row.official,side);
 return {name:row.name,club:row.club,identity:identityLook(row.identity_state),slot:row.slot,players:Number(row.players),formalEnabled:enabled,
 todos:clubTodos373({trial:row.trial,permanent:row.official,side,players:Number(row.players),formalEnabled:enabled,incoming:Number(row.incoming??0),incomingDeadline:row.incoming_deadline==null?null:Number(row.incoming_deadline),unbound:Number(row.unbound??0)}),
 journey:{trial:seasonJourney370(row.trial,side,Number(row.players),"trial",enabled),permanent:seasonJourney370(row.official,side,Number(row.players),"permanent",enabled)},
 wallet:{balance,frozen,available:balance-frozen,draft:Number(row.draft),fragments:Number(row.fragments),cores:Number(row.cores),items:Number(row.items),listed:Number(row.listed)},
 facilityPermanent:permanentFacilitySnapshot(row.permanent_facility_levels??{},row.permanent_facility_history??[],balance,frozen),
 facilityTest:facilityTrialSnapshot(row.facility_levels??{},row.facility_history??[]),
 trial:seasonOverview(row.trial,side),permanent:{exists:official.exists,phase:official.phase,heroes:official.heroes,growth:(row.official?.recruit?.signed??[]).filter((h:any)=>h.owner===side).map((h:any)=>({id:h.id,...experienceProgress(h)}))},formal:enabled?official:null,asOf:Date.now()};
}
export function clubOverviewApi(db:pg.Pool,user:(q:Request)=>Promise<any>){
 return async(q:Request,r:Response)=>{
  const u=await user(q);if(!u)return r.status(401).json({error:"请登录"});
  if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(q.params.id))return r.status(404).json({error:"世界不存在"});
  const enabled=formalEnabled();
  const result=await db.query(`SELECT w.name,c.name AS club,c.slot,i.state AS identity_state,wa.operating,wa.draft,
    (SELECT count(*)::int FROM clubs x WHERE x.world_id=w.id) AS players,
    COALESCE(m.fragments,0) AS fragments,COALESCE(m.cores,0) AS cores,
    (SELECT COALESCE(sum(a.high),0) FROM economy_auctions a WHERE a.world_id=w.id AND a.leader_id=c.id AND a.state='open') + (SELECT COALESCE(sum(d.give_gold),0) FROM economy_deals_351 d WHERE d.world_id=w.id AND d.proposer_id=c.id AND d.state='open' AND d.closes_at>now()) AS frozen,
    (SELECT count(*)::int FROM economy_items i WHERE i.world_id=w.id AND i.owner_id=c.id AND i.state='owned') AS items,
    (SELECT count(*)::int FROM economy_items i WHERE i.world_id=w.id AND i.owner_id=c.id AND i.state='owned' AND NOT EXISTS(SELECT 1 FROM formal_gear_315 g WHERE g.item_id=i.id)) AS unbound,
    (SELECT count(*)::int FROM economy_deals_351 d WHERE d.world_id=w.id AND d.recipient_id=c.id AND d.state='open' AND d.closes_at>now()) AS incoming,
    (SELECT (extract(epoch FROM min(d.closes_at))*1000)::bigint FROM economy_deals_351 d WHERE d.world_id=w.id AND d.recipient_id=c.id AND d.state='open' AND d.closes_at>now()) AS incoming_deadline,
    (SELECT count(*)::int FROM economy_listings l WHERE l.world_id=w.id AND l.seller_id=c.id AND l.state='open') AS listed,
    t.state AS trial,f.state AS official, ${facilityTrialColumns}, ${permanentFacilityColumns}
    FROM worlds w JOIN clubs c ON c.world_id=w.id JOIN wallets wa ON wa.club_id=c.id
    LEFT JOIN club_identity_368 i ON i.club_id=c.id
    LEFT JOIN economy_materials m ON m.club_id=c.id
    LEFT JOIN season_trials_314 t ON t.world_id=w.id
    LEFT JOIN formal_seasons_315 f ON f.world_id=w.id
    WHERE w.id=$1 AND c.user_id=$2 AND w.deleted_at IS NULL`,[q.params.id,u.id]);
  if(!result.rows[0])return r.status(404).json({error:"世界不存在或你不属于该世界"});
  return r.json(clubOverview(result.rows[0],enabled));
 }
}
