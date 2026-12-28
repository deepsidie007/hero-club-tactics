import {lockedByOffer} from "./trade.js";
// Formal assets are isolated from trial tables. Every function requires the world row lock and the same DB transaction.
import type pg from "pg";
import {slots,template,validLoadout,type Loadout} from "./equipment.js";
import type {Season} from "./season.js";
import type {Side} from "./recruitment.js";
import {cents,money} from "./economy.js";
type C=pg.PoolClient;
export type Club={id:string;slot:number;name:string};
export const formalEnabled=()=>process.env.HCT_ENABLE_FORMAL==="1";
export const formalSchema=`
CREATE TABLE IF NOT EXISTS formal_seasons_315(world_id uuid PRIMARY KEY REFERENCES worlds(id),state jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS formal_requests_315(club_id uuid NOT NULL REFERENCES clubs(id),request_id uuid NOT NULL,fingerprint text NOT NULL,PRIMARY KEY(club_id,request_id));
CREATE TABLE IF NOT EXISTS formal_events_315(world_id uuid NOT NULL REFERENCES worlds(id), season integer NOT NULL, fixture integer NOT NULL, revision integer NOT NULL, side integer NOT NULL, command text NOT NULL, target integer NOT NULL, snapshot jsonb NOT NULL, PRIMARY KEY(world_id,season,fixture,revision));
CREATE TABLE IF NOT EXISTS formal_heroes_315(world_id uuid NOT NULL REFERENCES worlds(id),hero integer NOT NULL CHECK(hero BETWEEN 0 AND 12 AND hero<>8),club_id uuid NOT NULL,build jsonb NOT NULL,played integer NOT NULL CHECK(played>=0), PRIMARY KEY(world_id,hero), FOREIGN KEY(world_id,club_id) REFERENCES clubs(world_id,id));
CREATE TABLE IF NOT EXISTS formal_gear_315(world_id uuid NOT NULL,hero integer NOT NULL,slot text NOT NULL CHECK(slot IN ('武器','头盔','胸甲','鞋','戒指','饰品')),item_id uuid NOT NULL UNIQUE,level integer NOT NULL CHECK(level BETWEEN 0 AND 3),PRIMARY KEY(world_id,hero,slot),FOREIGN KEY(world_id,hero) REFERENCES formal_heroes_315(world_id,hero),FOREIGN KEY(world_id,item_id) REFERENCES economy_items(world_id,id));
CREATE TABLE IF NOT EXISTS formal_xp_awards_352(world_id uuid NOT NULL,season integer NOT NULL,fixture integer NOT NULL,hero integer NOT NULL,club_id uuid NOT NULL,amount integer NOT NULL CHECK(amount>0),PRIMARY KEY(world_id,season,fixture,hero),FOREIGN KEY(world_id,hero) REFERENCES formal_heroes_315(world_id,hero),FOREIGN KEY(world_id,club_id) REFERENCES clubs(world_id,id));
CREATE TABLE IF NOT EXISTS formal_reward_315(world_id uuid NOT NULL REFERENCES worlds(id), season integer NOT NULL,fixture integer NOT NULL,club_id uuid NOT NULL,kind text NOT NULL,amount bigint NOT NULL,PRIMARY KEY(world_id,season,fixture,club_id,kind),FOREIGN KEY(world_id,club_id) REFERENCES clubs(world_id,id));
`;
const one=async(c:C,sql:string,args:any[]=[]) => (await c.query(sql,args)).rows[0];
const uid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
export type Balances={cash:[number,number];draft:[number,number];held:[number,number];fragments:[number,number];cores:[number,number]};
export async function loadBalances(c:C,clubs:Club[]):Promise<Balances>{
 const b:Balances={cash:[0,0],draft:[0,0],held:[0,0],fragments:[0,0],cores:[0,0]};
 for(const a of clubs){const i=a.slot-1;const w=await one(c,"SELECT operating,draft FROM wallets WHERE club_id=$1 FOR UPDATE",[a.id]);if(!w)throw Error("钱包不存在");b.cash[i]=cents(w.operating);b.draft[i]=Number(w.draft);
 const h=await one(c,"SELECT COALESCE(sum(high),0) + (SELECT COALESCE(sum(give_gold),0) FROM economy_deals_351 WHERE proposer_id=$1 AND state='open' AND closes_at>now()) AS total FROM economy_auctions WHERE leader_id=$1 AND state='open'",[a.id]);b.held[i]=Number(h.total);
 const m=await one(c,"SELECT fragments,cores FROM economy_materials WHERE club_id=$1",[a.id]);b.fragments[i]=m?.fragments??0;b.cores[i]=m?.cores??0;}
 return b;
}
export function hydrateWallet(s:Season,b:Balances){
 if(s.recruit){s.recruit.cash=b.cash.map(x=>x/100) as [number,number];s.recruit.draft=[...b.draft];}
 s.fragments=[...b.fragments];s.cores=[...b.cores];
}
export function validateWalletDelta(b:Balances,s:Season){
 if(!s.recruit)return;
 for(const i of [0,1] as const){const n=cents(s.recruit.cash[i]);if(n<b.held[i]||!Number.isSafeInteger(s.recruit.draft[i])||s.recruit.draft[i]<0)throw Error("经营可用资金或选秀资金不足（含拍卖与交易冻结）");}
}
export async function equipOwned(c:C,world:string,clubs:Club[],s:Season,side:Side,hero:unknown,chosen:unknown){
 const h=s.recruit?.signed.find(x=>x.id===hero&&x.owner===side);
 if(!h||s.current||s.recruit!.phase!=="management"||lockedByOffer(s.recruit!,h.id))throw Error("英雄不属于本俱乐部或装备已锁定");
 if(!chosen||typeof chosen!=="object"||Array.isArray(chosen))throw Error("装备槽位无效");
 const entries=Object.entries(chosen);const loadout:Loadout={items:{}};const used=new Set<string>();const rows:{slot:string;id:string;level:number}[]=[];
 for(const [slot,value] of entries){
  const v=value as any;if(!slots.includes(slot as any)||!v||!uid(v.id)||!Number.isInteger(v.level)||used.has(v.id))throw Error("装备编号或强化等级无效");
  const a=await one(c,`SELECT i.*,g.hero AS equipped_hero FROM economy_items i LEFT JOIN formal_gear_315 g ON g.item_id=i.id WHERE i.id=$1 AND i.world_id=$2 AND i.owner_id=$3 AND i.state='owned' AND NOT EXISTS(SELECT 1 FROM economy_listings l WHERE l.item_id=i.id AND l.state='open') AND NOT EXISTS(SELECT 1 FROM economy_deals_351 d WHERE d.state='open' AND d.closes_at>now() AND i.id=ANY(d.give_items))`,[v.id,world,clubs[side].id]);
  if(!a||a.equipped_hero!==null&&a.equipped_hero!==h.id||template(a.name)?.[0]!==slot||v.level<0||v.level>a.unlocked)throw Error("装备不属于该英雄、已挂牌或强化等级无效");
  used.add(v.id);rows.push({slot,id:v.id,level:v.level});loadout.items[slot as typeof slots[number]]={name:a.name,unlocked:a.unlocked,level:v.level,...(a.mod?{mod:a.mod}:{})};
 }
 if(!validLoadout(h.id,loadout))throw Error("装备评分或属性超过上限");
 await c.query("DELETE FROM formal_gear_315 WHERE world_id=$1 AND hero=$2",[world,h.id]);
 for(const row of rows)await c.query("INSERT INTO formal_gear_315 VALUES($1,$2,$3,$4,$5)",[world,h.id,row.slot,row.id,row.level]);
 h.build.equipment=loadout;s.recruit!.version++;s.version++;
}
export async function syncHeroes(c:C,world:string,clubs:Club[],before:Season,after:Season){
 for(const h of after.recruit?.signed??[]){
  const old=before.recruit?.signed.find(x=>x.id===h.id);
  if(old&&old.owner!==h.owner)await c.query("UPDATE economy_items SET owner_id=$3 WHERE world_id=$1 AND id IN (SELECT item_id FROM formal_gear_315 WHERE world_id=$1 AND hero=$2)",[world,h.id,clubs[h.owner].id]);
  await c.query("INSERT INTO formal_heroes_315(world_id,hero,club_id,build,played) VALUES($1,$2,$3,$4,$5) ON CONFLICT(world_id,hero) DO UPDATE SET club_id=EXCLUDED.club_id,build=EXCLUDED.build,played=EXCLUDED.played",[world,h.id,clubs[h.owner].id,JSON.stringify(h.build),h.played]);
 }
}
export async function verifyGear(c:C,world:string,clubs:Club[],s:Season){
 for(const h of s.recruit?.signed??[]){
  const rows=(await c.query("SELECT g.slot,g.level,i.id,i.name,i.unlocked,i.mod,i.owner_id,i.state FROM formal_gear_315 g JOIN economy_items i ON i.id=g.item_id WHERE g.world_id=$1 AND g.hero=$2",[world,h.id])).rows;
  const loadout:Loadout={items:{}};
  for(const a of rows){if(a.owner_id!==clubs[h.owner].id||a.state!=="owned"||a.level>a.unlocked)throw Error("装备归属或强化状态不一致");loadout.items[a.slot as typeof slots[number]]={name:a.name,unlocked:a.unlocked,level:a.level,...(a.mod?{mod:a.mod}:{})};}
  if(!validLoadout(h.id,loadout))throw Error("正式装备不合法");
  h.build.equipment=loadout;
 }
}
export async function persistAssets(c:C,world:string,clubs:Club[],before:Season,after:Season,b:Balances,reason:string){
 if(!after.recruit)return;
 validateWalletDelta(b,after);
 const ledger=after.ledger.slice(before.ledger.length);
 for(const i of [0,1] as const){
  const club=clubs[i].id,delta=cents(after.recruit.cash[i])-b.cash[i],draft=after.recruit.draft[i];
  let balance=b.cash[i];
  const entries=ledger.filter(v=>v.side===i);
  for(const e of entries){
   const amount=cents(e.amount);await c.query("INSERT INTO formal_reward_315 VALUES($1,$2,$3,$4,$5,$6)",[world,e.season,e.fixture,club,e.reason,amount]);balance+=amount;
   await c.query("INSERT INTO economy_ledger(world_id,club_id,action,detail,amount,balance) VALUES($1,$2,$3,$4,$5,$6)",[world,club,e.reason,"赛季"+e.season+" · 第"+e.fixture+"场",amount,balance]);
  }
  const remainder=b.cash[i]+delta-balance;if(remainder){balance+=remainder;const trade=reason==="accept"?after.recruit.offers.find(o=>o.state==="sold"&&before.recruit?.offers.find(p=>p.id===o.id)?.state==="open"):undefined;await c.query("INSERT INTO economy_ledger(world_id,club_id,action,detail,amount,balance) VALUES($1,$2,$3,$4,$5,$6)",[world,club,trade?"英雄转会":"英雄经营",trade?"报价 "+trade.id+" · 英雄 #"+trade.hero+(trade.requestedHero===undefined?"":" ↔ #"+trade.requestedHero):reason,remainder,balance]);}
  if(delta||draft!==b.draft[i])await c.query("UPDATE wallets SET operating=$2,draft=$3 WHERE club_id=$1",[club,money(b.cash[i]+delta),draft]);
  const fr=after.fragments[i]-b.fragments[i],cr=after.cores[i]-b.cores[i];
  if(fr||cr){
   const completed=before.current?.fixture??after.fixtures.find(f=>f.result!==undefined)?.id??0;
   if(fr)await c.query("INSERT INTO formal_reward_315 VALUES($1,$2,$3,$4,'碎片',$5)",[world,before.number,completed,club,fr]);
   if(cr)await c.query("INSERT INTO formal_reward_315 VALUES($1,$2,$3,$4,'核心',$5)",[world,before.number,completed,club,cr]);
   await c.query("INSERT INTO economy_materials(club_id,fragments,cores) VALUES($1,$2,$3) ON CONFLICT(club_id) DO UPDATE SET fragments=economy_materials.fragments+EXCLUDED.fragments,cores=economy_materials.cores+EXCLUDED.cores",[club,fr,cr]);
  }
 }
 await syncHeroes(c,world,clubs,before,after);
 for(const f of after.fixtures){if(f.result===undefined||f.extra||!f.xpAwards?.length||before.number===after.number&&before.fixtures.some(p=>p.id===f.id&&p.result!==undefined))continue;
  for(const a of f.xpAwards)await c.query("INSERT INTO formal_xp_awards_352(world_id,season,fixture,hero,club_id,amount) VALUES($1,$2,$3,$4,$5,$6)",[world,after.number,f.id,a.hero,clubs[a.side].id,a.amount]);
 }
}
