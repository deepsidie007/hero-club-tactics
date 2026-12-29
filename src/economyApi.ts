import {loadFacilityBenefits} from "./facilityBenefitsDb354.js";
import {equipmentUpgradeQuote} from "./facilityBenefits354.js";
import {DealError,mutateDeal351,dealSnapshot351,expireDeals351,itemLocked351} from "./bundleTrade351.js";
import {randomUUID} from "node:crypto";
import type {Request,Response} from "express";
import type pg from "pg";
import {templates} from "./equipment.js";
import {itemRule,cents,money,circulation,circulationPrice,uniqueRotation,uniqueAuctionChoice,uniqueSnapshot,type UniqueItem,type NameAuction,upgradeCost,sellValue,bidAllowed,fingerprint} from "./economy.js";
type C=pg.PoolClient;
type Context={world:string;club:string;clubs:{id:string;name:string;slot:number}[];period:number};
class Rejected extends Error{}
const reject=(s:string):never=>{throw new Rejected(s)};
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const one=async(c:C,sql:string,args:any[]=[]) => (await c.query(sql,args)).rows[0];
const getBalance=async(c:C,club:string)=>cents((await one(c,"SELECT operating FROM wallets WHERE club_id=$1 FOR UPDATE",[club])).operating);
async function held(c:C,club:string,except?:string){
 const row=await one(c,"SELECT COALESCE(sum(high),0) + (SELECT COALESCE(sum(give_gold),0) FROM economy_deals_351 WHERE proposer_id=$1 AND state='open' AND closes_at>now()) AS total FROM economy_auctions WHERE leader_id=$1 AND state='open' AND ($2::uuid IS NULL OR id<>$2)",[club,except??null]);return Number(row.total);
}
async function change(c:C,x:Context,club:string,delta:number,action:string,detail:string,except?:string){
 if(!Number.isSafeInteger(delta))throw Error("经营金额必须为整数分");
 const balance=await getBalance(c,club);if(delta<0&&balance+delta<await held(c,club,except))reject("可用经营金币不足（含拍卖与交易冻结）");
 const next=balance+delta;if(next<0)reject("经营金币不足");
 await c.query("UPDATE wallets SET operating=$2 WHERE club_id=$1",[club,money(next)]);
 await c.query("INSERT INTO economy_ledger(world_id,club_id,action,detail,amount,balance) VALUES($1,$2,$3,$4,$5,$6)",[x.world,club,action,detail,delta,next]);
}
async function availability(c:C,x:Context){
 const items:UniqueItem[]=(await c.query("SELECT id,name,state,owner_id,unlocked,upgrade_paid,mod FROM economy_items WHERE world_id=$1 AND state<>'destroyed'",[x.world])).rows;
 const auctions:NameAuction[]=(await c.query("SELECT id,name,item_id FROM economy_auctions WHERE world_id=$1 AND state='open' ORDER BY id",[x.world])).rows;
 return {items,auctions};
}
async function issue(c:C,x:Context,name:string,owner:string|null){
 const {items,auctions}=await availability(c,x);if(!circulation(name,items,auctions).unissued)reject("本世界同名装备已存在或正在拍卖");
 const r=itemRule(name),id=randomUUID();
 await c.query("INSERT INTO economy_items(id,world_id,owner_id,name,relic,state) VALUES($1,$2,$3,$4,$5,$6)",[id,x.world,owner,name,r.relic,owner?"owned":"system"]);return id;
}
async function claim(c:C,x:Context,id:string,owner:string){
 const result=await c.query("UPDATE economy_items SET owner_id=$2,state='owned' WHERE id=$1 AND world_id=$3 AND state='system'",[id,owner,x.world]);
 if(!result.rowCount)reject("装备流通状态已改变");
}
async function openAuction(c:C,x:Context,choice:{name:string;item?:UniqueItem}|null){
 if(!choice)return;
 const {name,item}=choice,id=item?.id??await issue(c,x,name,null);
 await c.query("INSERT INTO economy_auctions(id,world_id,period,name,item_id,base,closes_at) VALUES($1,$2,$3,$4,$5,$6,now()+interval '24 hours')",[randomUUID(),x.world,x.period,name,id,circulationPrice(name,item)]);
}
// Migrate only unresolved legacy auctions that had no reserved instance; never touch owned gear.
async function reserveLegacyAuctions(c:C,x:Context){
 const {auctions}=await availability(c,x);
 for(const a of auctions.filter(a=>!a.item_id)){
  const now=await availability(c,x),status=circulation(a.name,now.items,now.auctions.filter(v=>v.id!==a.id));
  if(!status.available){
   await c.query("UPDATE economy_auctions SET state='unsold' WHERE id=$1",[a.id]);continue;
  }
  let id=status.recycled?.id;
  if(!id){
   // Existing legacy auction itself is the reservation, and must not block its own issuance.
   const r=itemRule(a.name);id=randomUUID();
   await c.query("INSERT INTO economy_items(id,world_id,owner_id,name,relic,state) VALUES($1,$2,NULL,$3,$4,'system')",[id,x.world,a.name,r.relic]);
  }
  // Existing bids retain their original auction price. A returned upgraded item is not silently awarded at an old quote.
  if(status.recycled&&circulationPrice(a.name,status.recycled)>itemRule(a.name).price){await c.query("UPDATE economy_auctions SET state='unsold' WHERE id=$1",[a.id]);continue;}
  await c.query("UPDATE economy_auctions SET item_id=$2 WHERE id=$1 AND state='open'",[a.id,id]);
 }
}
async function fillPeriod(c:C,x:Context,withRelic:boolean){
 const first=await availability(c,x),names=[...uniqueRotation(x.world,x.period,"精工",first.items,first.auctions),...uniqueRotation(x.world,x.period,"特性",first.items,first.auctions)];
 for(const n of names)await c.query("INSERT INTO economy_stock(world_id,period,name,remaining) VALUES($1,$2,$3,1) ON CONFLICT DO NOTHING",[x.world,x.period,n]);
 if(x.clubs.length===2){
  await openAuction(c,x,uniqueAuctionChoice(x.world,x.period,["精工","特性"],names,first.items,first.auctions));
  if(withRelic){const next=await availability(c,x);await openAuction(c,x,uniqueAuctionChoice(x.world,x.period,["遗物"],[],next.items,next.auctions));}
 }
}
async function init(c:C,x:Context){
 const created=await c.query("INSERT INTO economy_worlds(world_id) VALUES($1) ON CONFLICT DO NOTHING RETURNING period",[x.world]);
 x.period=created.rowCount?1:Number((await one(c,"SELECT period FROM economy_worlds WHERE world_id=$1",[x.world])).period);
 for(const m of x.clubs){
  const added=await c.query("INSERT INTO economy_materials(club_id) VALUES($1) ON CONFLICT DO NOTHING RETURNING club_id",[m.id]);
  if(added.rowCount)await change(c,x,m.id,0,"期初余额","沿用原经营钱包");
 }
 await reserveLegacyAuctions(c,x);
 if(created.rowCount)await fillPeriod(c,x,true);
 // If the first visit was single-player, create initial auctions after the opponent joins.
 if(!created.rowCount&&x.clubs.length===2&&!await one(c,"SELECT id FROM economy_auctions WHERE world_id=$1 LIMIT 1",[x.world])){
  const names=(await c.query("SELECT name FROM economy_stock WHERE world_id=$1 AND period=$2",[x.world,x.period])).rows.map(r=>r.name);
  const first=await availability(c,x);await openAuction(c,x,uniqueAuctionChoice(x.world,x.period,["精工","特性"],names,first.items,first.auctions));
  const next=await availability(c,x);await openAuction(c,x,uniqueAuctionChoice(x.world,x.period,["遗物"],[],next.items,next.auctions));
 }
}
async function settle(c:C,x:Context,a:any){
 if(a.state!=="open")return;
 if(a.leader_id){
  await change(c,x,a.leader_id,-Number(a.high),"拍卖成交",a.name,a.id);
  if(!a.item_id)reject("拍卖尚未保留装备实例");await claim(c,x,a.item_id,a.leader_id);
  await c.query("UPDATE economy_auctions SET state='sold' WHERE id=$1",[a.id]);
 }else await c.query("UPDATE economy_auctions SET state='unsold' WHERE id=$1",[a.id]);
}
async function expire(c:C,x:Context){
 for(const a of (await c.query("SELECT * FROM economy_auctions WHERE world_id=$1 AND state='open' AND closes_at<=now() ORDER BY id",[x.world])).rows)await settle(c,x,a);
}
export async function prepareFormalEconomy(c:C,world:string,clubs:Context["clubs"]){
 const x:Context={world,club:clubs[0].id,clubs,period:1};await init(c,x);await expire(c,x);await expireDeals351(c,x.world);
}
export async function rotateFormalShop(c:C,world:string,clubs:Context["clubs"],relic:boolean){
 const x:Context={world,club:clubs[0].id,clubs,period:Number((await one(c,"UPDATE economy_worlds SET period=period+1 WHERE world_id=$1 RETURNING period",[world])).period)};
 await fillPeriod(c,x,relic);
}
async function own(c:C,x:Context,id:unknown){
 if(!uuid(id))return reject("装备编号无效");
 const a=await one(c,"SELECT * FROM economy_items WHERE id=$1 AND world_id=$2 AND owner_id=$3 AND state='owned'",[id,x.world,x.club]);if(!a)return reject("装备不属于本俱乐部");
 if(await one(c,"SELECT item_id FROM formal_gear_315 WHERE item_id=$1",[id]))return reject("装备已绑定英雄，请先卸下");
 if(await one(c,"SELECT id FROM economy_listings WHERE item_id=$1 AND state='open'",[id]))return reject("装备已挂牌，先取消交易");
 if(await itemLocked351(c,a.id))return reject("装备已被组合报价锁定");
 return a;
}
const actions=["dealOffer","dealCounter","dealCancel","dealReject","dealAccept","buy","upgrade","modify","sell","salvage","forge","bid","pass","list","cancel","accept"];
export async function mutate(c:C,x:Context,b:Record<string,any>){
 const action=b.action;
 if(action.startsWith("deal")){await mutateDeal351(c,x,b,{balance:id=>getBalance(c,id),held:id=>held(c,id),change:(id,delta,detail)=>change(c,x,id,delta,"组合交易",detail)});
 }else if(action==="buy"){
  const r=itemRule(String(b.name));if(r.relic)reject("遗物不在普通商店出售");
  const pool=await availability(c,x),status=circulation(r.name,pool.items,pool.auctions);if(!status.available)reject("本世界同名装备已持有或正在拍卖");
  if(r.quality!=="制式"){
   const result=await c.query("UPDATE economy_stock SET remaining=0 WHERE world_id=$1 AND period=$2 AND name=$3 AND remaining>0 RETURNING remaining",[x.world,x.period,r.name]);if(!result.rowCount&&!status.recycled)reject("该装备已售罄或不在本期");
  }
  await change(c,x,x.club,-circulationPrice(r.name,status.recycled),"商店购买",r.name);if(status.recycled)await claim(c,x,status.recycled.id,x.club);else await issue(c,x,r.name,x.club);
 }else if(["upgrade","modify","sell","salvage","list"].includes(action)){
  const a=await own(c,x,b.id),r=itemRule(a.name);
  if(action==="upgrade"){
   if(a.unlocked>=3)reject("已强化至+3");const level=a.unlocked+1,benefits=await loadFacilityBenefits(c,x.club),fee=equipmentUpgradeQuote(r.price,level,benefits);
   await change(c,x,x.club,-fee,"强化",r.name+" +"+level+(benefits.forge?"（工坊减免 "+benefits.forge+"%）":""));await c.query("UPDATE economy_items SET unlocked=$2,upgrade_paid=upgrade_paid+$3 WHERE id=$1",[a.id,level,fee]);
  }else if(action==="modify"){
   if(a.unlocked!==3||!["def","mdef"].includes(b.mod)||a.mod===b.mod)reject("仅+3装备可改造，且需选择不同分支");
   await change(c,x,x.club,-r.price/2,"改造",r.name+" "+b.mod);await c.query("UPDATE economy_items SET mod=$2 WHERE id=$1",[a.id,b.mod]);
  }else if(action==="sell"){
   if(b.confirm!==true)reject("请确认出售");await change(c,x,x.club,sellValue(r.price,Number(a.upgrade_paid)),"系统回收",r.name);
   await c.query("UPDATE economy_items SET state='system',owner_id=NULL WHERE id=$1",[a.id]);
  }else if(action==="salvage"){
   if(b.confirm!==true)reject("请确认分解");
   await c.query("UPDATE economy_items SET state='destroyed',owner_id=NULL WHERE id=$1",[a.id]);
   await c.query("UPDATE economy_materials SET fragments=fragments+$2,cores=cores+$3 WHERE club_id=$1",[x.club,r.salvage,r.salvageCore]);
   await change(c,x,x.club,0,"分解",r.name+" +"+r.salvage+"碎片"+(r.salvageCore?" +1核心":""));
  }else{
   if(x.clubs.length!==2)reject("需双方加入世界");
   const price=cents(b.price);if(price<=0)reject("挂牌价格必须大于0");
   await c.query("INSERT INTO economy_listings(id,world_id,item_id,seller_id,price) VALUES($1,$2,$3,$4,$5)",[randomUUID(),x.world,a.id,x.club,price]);
  }
 }else if(action==="forge"){
  const r=itemRule(String(b.name));if(!r.forge)reject("制式只能购买");
  const pool=await availability(c,x);if(!circulation(r.name,pool.items,pool.auctions).unissued)reject("本世界同名装备已发行（回收装备走商店或拍卖）");
  const m=await c.query("UPDATE economy_materials SET fragments=fragments-$2,cores=cores-$3 WHERE club_id=$1 AND fragments>=$2 AND cores>=$3 RETURNING club_id",[x.club,r.fragments,r.cores]);if(!m.rowCount)reject("锻造材料不足");
  await change(c,x,x.club,-r.forge,"锻造",r.name);await issue(c,x,r.name,x.club);
 }else if(action==="bid"||action==="pass"){
  if(x.clubs.length!==2)reject("等待另一名经理加入");
  if(!uuid(b.id))reject("拍卖编号无效");
  const a=await one(c,"SELECT * FROM economy_auctions WHERE id=$1 AND world_id=$2 AND state='open' AND closes_at>now()",[b.id,x.world]);if(!a)reject("拍卖已结束");
  if(a.passed.includes(x.club))reject("你已放弃该拍卖");
  if(action==="bid"){
   if(a.leader_id===x.club)reject("你已经领先");
   const amount=cents(b.amount),available=await getBalance(c,x.club)-await held(c,x.club,a.id);
   if(!bidAllowed(amount,Number(a.base),Number(a.high),available))reject("报价不足或可用金币不足");
   await c.query("UPDATE economy_auctions SET leader_id=$2,high=$3 WHERE id=$1",[a.id,x.club,amount]);a.leader_id=x.club;a.high=amount;
   if(a.passed.length===1)await settle(c,x,a);
  }else{
   if(a.leader_id===x.club)reject("领先者不能撤回有效报价");
   a.passed.push(x.club);await c.query("UPDATE economy_auctions SET passed=$2 WHERE id=$1",[a.id,a.passed]);
   if(a.leader_id||a.passed.length===2)await settle(c,x,a);
  }
 }else if(action==="cancel"||action==="accept"){
  if(!uuid(b.id))reject("交易编号无效");
  const l=await one(c,"SELECT l.*,i.name,i.owner_id,i.state AS item_state FROM economy_listings l JOIN economy_items i ON i.id=l.item_id WHERE l.id=$1 AND l.world_id=$2 AND l.state='open'",[b.id,x.world]);if(!l)reject("挂牌已结束");
  if(action==="cancel"){if(l.seller_id!==x.club)reject("仅卖家可撤回");await c.query("UPDATE economy_listings SET state='cancelled' WHERE id=$1",[l.id]);}
  else{
   if(l.seller_id===x.club||l.owner_id!==l.seller_id||l.item_state!=="owned"||b.confirm!==true)reject("交易不可成交");
   await change(c,x,x.club,-Number(l.price),"交易购买",l.name);await change(c,x,l.seller_id,Number(l.price),"交易出售",l.name);
   await c.query("UPDATE economy_items SET owner_id=$2 WHERE id=$1",[l.item_id,x.club]);await c.query("UPDATE economy_listings SET state='sold' WHERE id=$1",[l.id]);
  }
 }
}
async function snapshot(c:C,x:Context){
 const balance=await getBalance(c,x.club),frozen=await held(c,x.club);
 const wallet=await one(c,"SELECT draft FROM wallets WHERE club_id=$1",[x.club]),materials=await one(c,"SELECT fragments,cores FROM economy_materials WHERE club_id=$1",[x.club]);
 const stock=(await c.query("SELECT name,remaining FROM economy_stock WHERE world_id=$1 AND period=$2",[x.world,x.period])).rows;
 const items=(await c.query("SELECT i.id,i.name,i.unlocked,i.upgrade_paid,i.mod, l.id AS listing,g.hero AS equipped_hero,g.level AS equipped_level,g.slot AS equipped_slot, EXISTS(SELECT 1 FROM economy_deals_351 d WHERE d.state='open' AND d.closes_at>now() AND i.id=ANY(d.give_items)) AS deal_locked FROM economy_items i LEFT JOIN formal_gear_315 g ON g.item_id=i.id LEFT JOIN economy_listings l ON l.item_id=i.id AND l.state='open' WHERE i.world_id=$1 AND i.owner_id=$2 AND i.state='owned' ORDER BY i.name,i.id",[x.world,x.club])).rows.map(r=>({...r,upgrade_paid:Number(r.upgrade_paid)}));
 const listings=(await c.query("SELECT l.id,l.seller_id,l.price,i.name,i.unlocked,i.mod FROM economy_listings l JOIN economy_items i ON i.id=l.item_id WHERE l.world_id=$1 AND l.state='open' ORDER BY l.id",[x.world])).rows.map(r=>({...r,price:Number(r.price)}));
 const auctions=(await c.query("SELECT id,name,base,high,leader_id,passed,closes_at,state FROM economy_auctions WHERE world_id=$1 AND (period=$2 OR state='open') ORDER BY name",[x.world,x.period])).rows.map(r=>({...r,base:Number(r.base),high:Number(r.high)}));
 const pool=await availability(c,x),unique=uniqueSnapshot(x.world,x.club,pool.items,pool.auctions);
 const occupied=unique.filter(v=>!v.unissued).map(v=>v.name);
 const ledger=(await c.query("SELECT id,action,detail,amount,balance,created_at FROM economy_ledger WHERE club_id=$1 ORDER BY id DESC LIMIT 100",[x.club])).rows.map(r=>({...r,amount:Number(r.amount),balance:Number(r.balance)}));
 return {facilityBenefits:await loadFacilityBenefits(c,x.club),club:x.club,clubs:x.clubs,period:x.period,balance,frozen,available:balance-frozen,draft:wallet.draft,materials,stock,items,listings,auctions,occupied,unique,ledger,deals:await dealSnapshot351(c,x)};
}
export function economyApi(db:pg.Pool,user:(q:Request)=>Promise<any>){
 return async(q:Request,r:Response)=>{
  const u=await user(q);if(!u)return r.status(401).json({error:"请登录"});
  const world=q.params.id;if(!uuid(world))return r.status(404).json({error:"世界不存在"});
  const c=await db.connect();
  try{
   await c.query("BEGIN");
   // World-level lock serializes all actions, including first visit, two concurrent purchases and auction settlement.
   const w=await one(c,"SELECT id FROM worlds WHERE id=$1 AND deleted_at IS NULL FOR UPDATE",[world]);
   if(!w)reject("世界不存在");
   const club=await one(c,"SELECT id FROM clubs WHERE world_id=$1 AND user_id=$2",[world,u.id]);if(!club)reject("你不属于该世界");
   const clubs=(await c.query("SELECT id,name,slot FROM clubs WHERE world_id=$1 ORDER BY slot",[world])).rows;
   const x:Context={world,club:club.id,clubs,period:1};
   await init(c,x);await expire(c,x);await expireDeals351(c,x.world);
   if(q.method==="POST"){
    const b=q.body;if(!b||typeof b!=="object"||!uuid(b.requestId)||!actions.includes(b.action))reject("无效经营请求");
    const fp=fingerprint(b),existing=await one(c,"SELECT fingerprint FROM economy_requests WHERE club_id=$1 AND request_id=$2",[x.club,b.requestId]);
    if(existing){if(existing.fingerprint!==fp)reject("请求号已被其他操作使用");}
    else{await mutate(c,x,b);await c.query("INSERT INTO economy_requests(club_id,request_id,fingerprint) VALUES($1,$2,$3)",[x.club,b.requestId,fp]);}
   }
   const data=await snapshot(c,x);await c.query("COMMIT");return r.json(data);
  }catch(e){await c.query("ROLLBACK");if(e instanceof Error&&e.message==="equipment name already exists in this world")return r.status(422).json({error:"本世界同名装备已存在"});if(e instanceof Rejected||e instanceof DealError||e instanceof Error&&["装备不存在","金额必须为非负数，最多两位小数","金额超限"].includes(e.message))return r.status(422).json({error:e.message});throw e;}
  finally{c.release();}
 };
}
