// Read-only, member-scoped pre-season checks. No repair, initialization or settlement.
import type pg from "pg";
import type {Request,Response} from "express";
import {formalEnabled} from "./formalAssets.js";
import {eligibleRoster,type Season} from "./season.js";
import {validBuild} from "./growth.js";
import {template} from "./equipment.js";
import {recruitPool} from "./recruitment.js";

export type AuditStatus="pass"|"waiting"|"warning"|"blocked";
export type AuditCheck={id:string;label:string;status:AuditStatus;detail:string};
type Member={id:string;slot:number;wallet:boolean;funds:number;held:number;ledger:number|null;ledgerBroken:boolean};
type HeroRow={hero:number;club_id:string;build:unknown;played:number;earned:number};
type GearRow={hero:number;slot:string;level:number;name:string;unlocked:number;mod:string|null;state:string;owner_id:string|null;club_id:string};
export type AuditRow={members:Member[];season:Season|null;heroes:HeroRow[];gear:GearRow[];duplicates:number;facilitiesBroken:number};
const same=(a:unknown,b:unknown):boolean=>{
 if(a===b)return true;
 if(!a||!b||typeof a!=="object"||typeof b!=="object"||Array.isArray(a)!==Array.isArray(b))return false;
 const x=a as Record<string,unknown>,y=b as Record<string,unknown>;
 return Object.keys(x).length===Object.keys(y).length&&Object.keys(x).every(k=>Object.hasOwn(y,k)&&same(x[k],y[k]));
};
export function releaseAudit374(row:AuditRow,enabled:boolean,asOf=Date.now()){
 const checks:AuditCheck[]=[];
 const add=(id:string,label:string,status:AuditStatus,detail:string)=>checks.push({id,label,status,detail});
 const members=row.members, signed=row.season?.recruit?.signed??[];
 const rosterReady=eligibleRoster(row.season?.recruit??null);
 add("gate","正式赛事开关",enabled?"pass":"waiting",enabled?"正式赛事已允许开启，仍须双方确认。":"正式赛事尚未开放，永久管理与独立测试仍可使用。");
 add("members","双人俱乐部",members.length===2?"pass":"waiting",members.length===2?"两位经理已加入。":"等待另一位真人经理。");
 add("roster","永久阵容",rosterReady?"pass":"waiting",rosterReady?"12名英雄已完成签约并满足每队5–7名。":"完成永久选秀及阵容检查后方可开赛。");
 const walletsOK=members.every(m=>m.wallet&&Number.isSafeInteger(m.funds)&&m.funds>=0&&Number.isSafeInteger(m.held)&&m.held>=0&&m.held<=m.funds&&!m.ledgerBroken&&(m.ledger===null||m.ledger===m.funds));
 add("wallet","经营钱包与账本",walletsOK?"pass":"blocked",walletsOK?"钱包、已记录流水及冻结资金相符。":"发现钱包、流水或冻结资金异常；请联系维护人员核对。");
 const ids=new Set(signed.map(h=>h.id));
 const mirrorOK=ids.size===signed.length&&signed.length===row.heroes.length&&signed.every(h=>{
  const m=members.find(m=>m.slot===h.owner+1),r=row.heroes.find(r=>r.hero===h.id);
  return !!m&&!!r&&recruitPool(12).includes(h.id)&&r.club_id===m.id&&r.played===h.played&&same(r.build,h.build)&&validBuild(h.id,h.build);
 });
 add("heroes","英雄归属与培养",mirrorOK?"pass":"blocked",mirrorOK?"永久英雄归属、培养数据和签约存档一致。":"英雄数据或归属不一致；不会自动更改英雄。");
 const gearOK=row.gear.every(g=>g.owner_id===g.club_id&&g.state==="owned"&&g.level>=0&&g.level<=g.unlocked&&template(g.name)?.[0]===g.slot&&ids.has(g.hero))&&signed.every(h=>{
  const expected=Object.entries(h.build?.equipment?.items??{}),actual=row.gear.filter(g=>g.hero===h.id);
  return expected.length===actual.length&&expected.every(([slot,item])=>actual.some(g=>g.slot===slot&&g.name===item?.name&&g.level===item?.level&&g.unlocked===item?.unlocked&&(g.mod??undefined)===item?.mod));
 });
 add("gear","装备绑定",gearOK?"pass":"blocked",gearOK?"已穿戴装备与永久仓库所有权及强化状态一致。":"装备绑定或所有权异常；不会自动卸下、移转或删除。");
 add("unique","唯一装备",row.duplicates?"warning":"pass",row.duplicates?"存在历史同名装备，按既有规则保留旧实例；禁止新增重复。":"未发现存量同名装备。");
 const xpOK=signed.every(h=>{const r=row.heroes.find(r=>r.hero===h.id);return !!r&&Number.isSafeInteger(h.experience?.earned??0)&&(h.experience?.earned??0)===r.earned;});
 add("xp","正式经验记录",xpOK?"pass":"blocked",xpOK?"已获正式经验与比赛发放记录一致；旧等级补偿经验独立保留。":"正式经验与发放记录不一致；请先核对。");
 add("facilities","永久设施",row.facilitiesBroken?"blocked":"pass",row.facilitiesBroken?"设施等级与逐级升级记录不一致。":"永久建筑等级与升级记录相符。");
 const blocked=checks.some(c=>c.status==="blocked");
 return {asOf,checks,blocked,backupVerification:"unverified" as const,canOpen:!blocked&&enabled&&members.length===2&&rosterReady};
}

// A single MVCC snapshot; caller may additionally hold the world lock (openSeason).
// No fields containing rival assets/IDs, lineups, passwords, or invite codes leave the server.
export async function readReleaseAudit374(db:Pick<pg.Pool,"query">|Pick<pg.PoolClient,"query">,world:string,userId?:string):Promise<AuditRow|null>{
 const result=await db.query(`SELECT f.state AS season,
 COALESCE((SELECT jsonb_agg(jsonb_build_object(
 'id',c.id,'slot',c.slot,'wallet',w.club_id IS NOT NULL,'funds',w.operating*100,
 'held',(SELECT COALESCE(sum(a.high),0) FROM economy_auctions a WHERE a.world_id=x.id AND a.leader_id=c.id AND a.state='open')+
 (SELECT COALESCE(sum(d.give_gold),0) FROM economy_deals_351 d WHERE d.world_id=x.id AND d.proposer_id=c.id AND d.state='open' AND d.closes_at>now()),
 'ledger',(SELECT l.balance FROM economy_ledger l WHERE l.club_id=c.id ORDER BY l.id DESC LIMIT 1),
 'ledgerBroken',EXISTS(SELECT 1 FROM (SELECT amount,balance,lag(balance) OVER(ORDER BY id) AS previous FROM economy_ledger WHERE club_id=c.id) l WHERE previous IS NOT NULL AND previous+amount<>balance)
 ) ORDER BY c.slot) FROM clubs c LEFT JOIN wallets w ON w.club_id=c.id WHERE c.world_id=x.id),'[]'::jsonb) AS members,
 COALESCE((SELECT jsonb_agg(jsonb_build_object('hero',h.hero,'club_id',h.club_id,'build',h.build,'played',h.played,
 'earned',(SELECT COALESCE(sum(a.amount),0) FROM formal_xp_awards_352 a WHERE a.world_id=x.id AND a.hero=h.hero))) FROM formal_heroes_315 h WHERE h.world_id=x.id),'[]'::jsonb) AS heroes,
 COALESCE((SELECT jsonb_agg(jsonb_build_object('hero',g.hero,'slot',g.slot,'level',g.level,'name',i.name,'unlocked',i.unlocked,'mod',i.mod,'state',i.state,'owner_id',i.owner_id,'club_id',h.club_id))
 FROM formal_gear_315 g JOIN economy_items i ON i.id=g.item_id JOIN formal_heroes_315 h ON h.world_id=g.world_id AND h.hero=g.hero WHERE g.world_id=x.id),'[]'::jsonb) AS gear,
 (SELECT count(*)::int FROM (SELECT name FROM economy_items WHERE world_id=x.id AND state<>'destroyed' GROUP BY name HAVING count(*)>1) d) AS duplicates,
 (SELECT count(*)::int FROM clubs c CROSS JOIN unnest(ARRAY['hall','training','forge','academy','healing','honors']) k(facility)
 LEFT JOIN facility_levels_353 l ON l.club_id=c.id AND l.facility=k.facility
 WHERE c.world_id=x.id AND (COALESCE(l.level,1)-1<>(SELECT count(*) FROM facility_upgrades_353 u WHERE u.club_id=c.id AND u.facility=k.facility)
 OR EXISTS(SELECT 1 FROM facility_upgrades_353 u WHERE u.club_id=c.id AND u.facility=k.facility AND u.from_level>=COALESCE(l.level,1)))) AS "facilitiesBroken"
 FROM worlds x LEFT JOIN formal_seasons_315 f ON f.world_id=x.id
 WHERE x.id=$1 AND x.deleted_at IS NULL AND ($2::uuid IS NULL OR EXISTS(SELECT 1 FROM clubs c WHERE c.world_id=x.id AND c.user_id=$2))`,[world,userId??null]);
 return result.rows[0]??null;
}
export function releaseAuditApi374(db:pg.Pool,user:(q:Request)=>Promise<{id:string}|null>){
 return async(q:Request,r:Response)=>{
  const u=await user(q);if(!u)return r.status(401).json({error:"请登录"});
  if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(q.params.id))return r.status(404).json({error:"世界不存在"});
  const row=await readReleaseAudit374(db,q.params.id,u.id);
  if(!row)return r.status(404).json({error:"世界不存在或你不属于该世界"});
  return r.json(releaseAudit374(row,formalEnabled()));
 };
}
