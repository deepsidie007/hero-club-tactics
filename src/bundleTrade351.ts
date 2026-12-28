import {xpTotal} from "./experience352.js";
// All operations run under the existing world row lock and single transaction.
import type pg from 'pg';
import {randomUUID} from 'node:crypto';
import {cents,fingerprint} from './economy.js';
import {lockedByOffer} from './trade.js';
import {syncHeroes,verifyGear,type Club} from './formalAssets.js';
import type {Season} from './season.js';
import {advanceExpired,type Side} from './recruitment.js';
type C=pg.PoolClient;
export type Bundle={items:string[];heroes:number[];gold:number};
export type Deal={give:Bundle;take:Bundle};
type Context={world:string;club:string;clubs:Club[]};
type Funds={balance:(id:string)=>Promise<number>;held:(id:string)=>Promise<number>;change:(id:string,delta:number,detail:string)=>Promise<void>};
const one=async(c:C,sql:string,args:any[]=[]) => (await c.query(sql,args)).rows[0];
export const bundleSchema=`
CREATE TABLE IF NOT EXISTS economy_deals_351 (
 id uuid PRIMARY KEY, world_id uuid NOT NULL REFERENCES worlds(id), proposer_id uuid NOT NULL, recipient_id uuid NOT NULL,
 give_items uuid[] NOT NULL, take_items uuid[] NOT NULL, give_heroes int[] NOT NULL, take_heroes int[] NOT NULL,
 give_gold bigint NOT NULL CHECK(give_gold>=0), take_gold bigint NOT NULL CHECK(take_gold>=0),
 terms jsonb NOT NULL, parent_id uuid REFERENCES economy_deals_351(id), created_at timestamptz NOT NULL DEFAULT now(),
 closes_at timestamptz NOT NULL, state text NOT NULL DEFAULT 'open' CHECK(state IN ('open','sold','cancelled','rejected','countered','expired')),
 CHECK(proposer_id<>recipient_id), FOREIGN KEY(world_id,proposer_id) REFERENCES clubs(world_id,id), FOREIGN KEY(world_id,recipient_id) REFERENCES clubs(world_id,id)
);
CREATE INDEX IF NOT EXISTS economy_deals_open351 ON economy_deals_351(world_id,proposer_id) WHERE state='open';
`;
const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x);
export class DealError extends Error{}
const fail=(msg:string):never=>{throw new DealError(msg)};
function parseSide(v:any):Bundle{
 if(!v||!Array.isArray(v.items)||!Array.isArray(v.heroes)||v.items.length>12||v.heroes.length>7||!v.items.every(uuid)||!v.heroes.every((h:any)=>Number.isInteger(h)&&h>=0&&h<=12&&h!==8))return fail('资产选择无效');
 const items=v.items.map((i:string)=>i.toLowerCase()).sort(),heroes=[...v.heroes].sort((a,b)=>a-b);
 if(new Set(items).size!==items.length||new Set(heroes).size!==heroes.length)return fail('同一资产不可重复选择');
 return {items,heroes,gold:cents(v.gold??0)};
}
export function parseDeal(v:any):Deal{
 const give=parseSide(v.give),take=parseSide(v.take);
 const nonempty=(s:Bundle)=>s.items.length+s.heroes.length+s.gold>0;
 if(!nonempty(give)||!nonempty(take)||give.gold&&take.gold||give.items.some(i=>take.items.includes(i))||give.heroes.some(i=>take.heroes.includes(i)))return fail('双方须交换不同资产，金币只能单向补差');
 return {give,take};
}
export function rosterAfter(s:Season,give:number[],take:number[],side:Side){
 const r=s.recruit;if(!r||r.phase!=='management'||s.current)return fail('英雄仅在管理阶段、无进行中比赛时可交易');
 const n=r.signed.filter(h=>h.owner===side).length-give.length+take.length,other=r.signed.length-n;
 if(n<r.min||n>r.max||other<r.min||other>r.max)return fail('交易后双方阵容人数必须合法');
}
const canonical=(v:any):any=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const active="state='open' AND closes_at>now()";
export async function lockedHeroes351(c:C,world:string,except?:string):Promise<number[]>{
 const rows=(await c.query(`SELECT give_heroes FROM economy_deals_351 WHERE world_id=$1 AND ${active} AND ($2::uuid IS NULL OR id<>$2)`,[world,except??null])).rows;
 return rows.flatMap(r=>r.give_heroes);
}
export async function expireDeals351(c:C,world:string){await c.query("UPDATE economy_deals_351 SET state='expired' WHERE world_id=$1 AND state='open' AND closes_at<=now()",[world]);}
export async function itemLocked351(c:C,id:string,except?:string){return !!await one(c,`SELECT id FROM economy_deals_351 WHERE ${active} AND $1::uuid=ANY(give_items) AND ($2::uuid IS NULL OR id<>$2)`,[id,except??null]);}
function fromRow(r:any):Deal{return {give:{items:r.give_items,heroes:r.give_heroes,gold:Number(r.give_gold)},take:{items:r.take_items,heroes:r.take_heroes,gold:Number(r.take_gold)}};}
const heroSide=(x:Context,id:string)=>x.clubs.find(v=>v.id===id)!.slot-1 as Side;
async function state(c:C,world:string):Promise<Season|null>{const s:Season|null=(await one(c,'SELECT state FROM formal_seasons_315 WHERE world_id=$1',[world]))?.state??null; if(s?.recruit?.phase==='management'&&!s.current)advanceExpired(s.recruit,Date.now());return s;}
async function details(c:C,x:Context,owner:string,b:Bundle,s:Season|null,checkLocks:boolean,except?:string){
 const items=[];for(const id of b.items){
  const i=await one(c,`SELECT i.id,i.name,i.unlocked,i.mod FROM economy_items i WHERE i.id=$1 AND i.world_id=$2 AND i.owner_id=$3 AND i.state='owned' AND NOT EXISTS(SELECT 1 FROM formal_gear_315 g WHERE g.item_id=i.id) AND NOT EXISTS(SELECT 1 FROM economy_listings l WHERE l.item_id=i.id AND l.state='open')`,[id,x.world,owner]);
  if(!i||checkLocks&&await itemLocked351(c,id,except))return fail('装备已转移、穿戴、挂牌或被其他报价锁定');items.push(i);
 }
 const heroes=[];const locked=b.heroes.length&&checkLocks?await lockedHeroes351(c,x.world,except):[];
 for(const id of b.heroes){const h=s?.recruit?.signed.find(h=>h.id===id&&h.owner===heroSide(x,owner));
  if(!h||h.played<3||checkLocks&&(locked.includes(id)||lockedByOffer(s!.recruit!,id)))return fail('英雄归属、3场正式比赛保护期或报价锁定条件不满足');
  const gear=(await c.query('SELECT i.id,i.name,i.unlocked,i.mod,g.slot,g.level FROM formal_gear_315 g JOIN economy_items i ON i.id=g.item_id WHERE g.world_id=$1 AND g.hero=$2 ORDER BY g.slot',[x.world,id])).rows;
  heroes.push({id,level:h.build.level,xp:xpTotal(h),gear,signature:fingerprint({build:canonical(h.build)})});
 }
 return {items,heroes,gold:b.gold};
}
async function quote(c:C,x:Context,proposer:string,recipient:string,d:Deal,accept:boolean,except?:string){
 const containsHeroes=d.give.heroes.length+d.take.heroes.length>0,s=containsHeroes?await state(c,x.world):null;
 if(containsHeroes){if(!s)return fail('未开启永久英雄管理');rosterAfter(s,d.give.heroes,d.take.heroes,heroSide(x,proposer));await verifyGear(c,x.world,x.clubs,s);}
 const give=await details(c,x,proposer,d.give,s,true,except),take=await details(c,x,recipient,d.take,s,accept,except);
 return {terms:{give,take},s};
}
export async function mutateDeal351(c:C,x:Context,b:any,f:Funds){
 if(x.clubs.length!==2)return fail('需要双方经理加入世界');
 const counterpart=x.clubs.find(v=>v.id!==x.club)!.id,action=b.action;
 let prior:any;
 if(action!=='dealOffer'){
  if(!uuid(b.id))return fail('报价编号无效');prior=await one(c,`SELECT * FROM economy_deals_351 WHERE id=$1 AND world_id=$2 AND ${active}`,[b.id,x.world]);
  if(!prior)return fail('报价已结束或过期');
  if(action==='dealCancel'){if(prior.proposer_id!==x.club)return fail('仅发起者可撤回');await c.query("UPDATE economy_deals_351 SET state='cancelled' WHERE id=$1",[prior.id]);return;}
  if(prior.recipient_id!==x.club)return fail('仅接收者可回应');
  if(action==='dealReject'){await c.query("UPDATE economy_deals_351 SET state='rejected' WHERE id=$1",[prior.id]);return;}
 }
 if(action==='dealOffer'||action==='dealCounter'){
  const d=parseDeal(b);if(b.confirm!==true)return fail('请确认报价');
  if(prior)await c.query("UPDATE economy_deals_351 SET state='countered' WHERE id=$1",[prior.id]);
  const count=await one(c,`SELECT count(*)::int AS n FROM economy_deals_351 WHERE world_id=$1 AND proposer_id=$2 AND ${active}`,[x.world,x.club]);if(count.n>=3)return fail('最多同时发出3个组合报价');
  const {terms}=await quote(c,x,x.club,counterpart,d,false);
  if(d.give.gold>await f.balance(x.club)-await f.held(x.club))return fail('可用经营金币不足');
  await c.query(`INSERT INTO economy_deals_351(id,world_id,proposer_id,recipient_id,give_items,take_items,give_heroes,take_heroes,give_gold,take_gold,terms,parent_id,closes_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,now()+interval '24 hours')`,[randomUUID(),x.world,x.club,counterpart,d.give.items,d.take.items,d.give.heroes,d.take.heroes,d.give.gold,d.take.gold,JSON.stringify(terms),prior?.id??null]);return;
 }
 if(action!=='dealAccept'||b.confirm!==true)return fail('请明确确认交易');
 const d=fromRow(prior),{terms,s}=await quote(c,x,prior.proposer_id,x.club,d,true,prior.id);
 const comparable=structuredClone(terms);for(const k of ["give","take"] as const)for(const h of comparable[k].heroes)if(prior.terms[k].heroes.find((v:any)=>v.id===h.id)?.xp===undefined)delete (h as any).xp;
 if(JSON.stringify(canonical(comparable))!==JSON.stringify(canonical(prior.terms)))return fail('报价资产状态已变化，请拒绝或重新报价');
 // Release this offer's own reserve only inside this transaction, before checking gross debits.
 await c.query("UPDATE economy_deals_351 SET state='sold' WHERE id=$1",[prior.id]);
 for(const [id,gold] of [[prior.proposer_id,d.give.gold],[x.club,d.take.gold]] as [string,number][])if(gold>await f.balance(id)-await f.held(id))return fail('一方可用经营金币不足');
 const detail='组合交易 '+prior.id;
 const delta=d.take.gold-d.give.gold;await f.change(prior.proposer_id,delta,detail);await f.change(x.club,-delta,detail);
 for(const [items,to] of [[d.give.items,x.club],[d.take.items,prior.proposer_id]] as [string[],string][])for(const id of items)await c.query('UPDATE economy_items SET owner_id=$2 WHERE id=$1',[id,to]);
 if(s){const before=structuredClone(s),r=s.recruit!,from=heroSide(x,prior.proposer_id),to=heroSide(x,x.club);const now=Date.now();
  const moved=[...d.give.heroes,...d.take.heroes];for(const h of r.signed.filter(h=>moved.includes(h.id))){h.owner=h.owner===from?to:from;h.played=0;h.history.push({side:h.owner,price:0,at:now,tradeId:prior.id,cash:Math.abs(delta)/100,cashPayer:delta>0?to:from});}
  for(const o of r.offers)if(o.state==='open'&&[o.hero,o.requestedHero].some(id=>id!==undefined&&moved.includes(id))){o.state='cancelled';o.closedAt=now;}
  r.cash=[await f.balance(x.clubs[0].id)/100,await f.balance(x.clubs[1].id)/100];r.log.push('组合交易 '+prior.id+' · '+moved.map(h=>'#'+h).join(' / '));r.version++;s.version++;
  await syncHeroes(c,x.world,x.clubs,before,s);await c.query('UPDATE formal_seasons_315 SET state=$2 WHERE world_id=$1',[x.world,JSON.stringify(s)]);
 }
 // Quotes requesting a moved asset are stale and cannot settle; release their reservations now.
 await c.query(`UPDATE economy_deals_351 SET state='cancelled' WHERE world_id=$1 AND ${active} AND (take_items && $2::uuid[] OR take_heroes && $3::int[])`,[x.world,[...d.give.items,...d.take.items],[...d.give.heroes,...d.take.heroes]]);
}
export async function dealSnapshot351(c:C,x:Context){
 const offers=(await c.query(`SELECT id,proposer_id,recipient_id,give_gold,take_gold,terms,parent_id,created_at,closes_at,state FROM economy_deals_351 WHERE world_id=$1 ORDER BY (state='open') DESC,created_at DESC LIMIT 100`,[x.world])).rows;
 const items=(await c.query(`SELECT i.id,i.name,i.unlocked,i.mod,i.owner_id FROM economy_items i WHERE i.world_id=$1 AND i.state='owned' AND NOT EXISTS(SELECT 1 FROM formal_gear_315 g WHERE g.item_id=i.id) AND NOT EXISTS(SELECT 1 FROM economy_listings l WHERE l.item_id=i.id AND l.state='open') AND NOT EXISTS(SELECT 1 FROM economy_deals_351 d WHERE d.${active.replace(' AND ',' AND d.')} AND i.id=ANY(d.give_items)) ORDER BY i.name,i.id`,[x.world])).rows;
 const s=await state(c,x.world),locks=await lockedHeroes351(c,x.world);
 const heroes=s?.recruit?.signed.map(h=>({id:h.id,owner_id:x.clubs[h.owner]?.id,level:h.build.level,played:h.played,eligible:s.recruit!.phase==='management'&&!s.current&&h.played>=3&&!locks.includes(h.id)&&!lockedByOffer(s.recruit!,h.id)}))??[];
 return {offers,items,heroes};
}
