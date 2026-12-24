import {randomUUID} from "node:crypto";
import type {Request,Response} from "express";
import type pg from "pg";
import {templates} from "./equipment.js";
import {itemRule,cents,money,rotation,auctionChoice,orderPool,availableRelic,upgradeCost,sellValue,bidAllowed,fingerprint} from "./economy.js";
type C=pg.PoolClient;
type Context={world:string;club:string;clubs:{id:string;name:string;slot:number}[];period:number};
class Rejected extends Error{}
const reject=(s:string):never=>{throw new Rejected(s)};
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const one=async(c:C,sql:string,args:any[]=[]) => (await c.query(sql,args)).rows[0];
const getBalance=async(c:C,club:string)=>cents((await one(c,"SELECT operating FROM wallets WHERE club_id=$1 FOR UPDATE",[club])).operating);
async function held(c:C,club:string,except?:string){
 const row=await one(c,"SELECT COALESCE(sum(high),0) AS total FROM economy_auctions WHERE leader_id=$1 AND state='open' AND ($2::uuid IS NULL OR id<>$2)",[club,except??null]);return Number(row.total);
}
async function change(c:C,x:Context,club:string,delta:number,action:string,detail:string,except?:string){
 const balance=await getBalance(c,club);if(delta<0&&balance+delta<await held(c,club,except))reject("可用经营金币不足（含拍卖冻结）");
 const next=balance+delta;if(next<0)reject("经营金币不足");
 await c.query("UPDATE wallets SET operating=$2 WHERE club_id=$1",[club,money(next)]);
 await c.query("INSERT INTO economy_ledger(world_id,club_id,action,detail,amount,balance) VALUES($1,$2,$3,$4,$5,$6)",[x.world,club,action,detail,delta,next]);
}
async function issue(c:C,x:Context,name:string,owner:string|null){
 const r=itemRule(name),id=randomUUID();
 await c.query("INSERT INTO economy_items(id,world_id,owner_id,name,relic,state) VALUES($1,$2,$3,$4,$5,$6)",[id,x.world,owner,name,r.relic,owner?"owned":"system"]);return id;
}
async function openAuction(c:C,x:Context,name:string,item?:string){
 const r=itemRule(name);
 await c.query("INSERT INTO economy_auctions(id,world_id,period,name,item_id,base,closes_at) VALUES($1,$2,$3,$4,$5,$6,now()+interval '24 hours')",[randomUUID(),x.world,x.period,name,item??null,r.price]);
}
async function init(c:C,x:Context){
 const created=await c.query("INSERT INTO economy_worlds(world_id) VALUES($1) ON CONFLICT DO NOTHING RETURNING period",[x.world]);
 x.period=created.rowCount?1:Number((await one(c,"SELECT period FROM economy_worlds WHERE world_id=$1",[x.world])).period);
 for(const m of x.clubs){
  const added=await c.query("INSERT INTO economy_materials(club_id) VALUES($1) ON CONFLICT DO NOTHING RETURNING club_id",[m.id]);
  if(added.rowCount)await change(c,x,m.id,0,"期初余额","沿用原经营钱包");
 }
 if(created.rowCount){
 const names=[...rotation(x.world,1,"精工"),...rotation(x.world,1,"特性")];
 for(const n of names)await c.query("INSERT INTO economy_stock(world_id,period,name,remaining) VALUES($1,1,$2,1)",[x.world,n]);
 }
 // Open the first two auctions only once both managers have joined. No client refresh or reconnect can recreate them.
 if(x.clubs.length===2&&!await one(c,"SELECT id FROM economy_auctions WHERE world_id=$1 LIMIT 1",[x.world])){
  const names=[...rotation(x.world,1,"精工"),...rotation(x.world,1,"特性")];
  await openAuction(c,x,auctionChoice(x.world,1,names));
  const relic=orderPool(x.world,"遗物",0)[0];const id=await issue(c,x,relic,null);await openAuction(c,x,relic,id);
 }
}
async function settle(c:C,x:Context,a:any){
 if(a.state!=="open")return;
 if(a.leader_id){
  await change(c,x,a.leader_id,-Number(a.high),"拍卖成交",a.name,a.id);
  if(a.item_id){const r=await c.query("UPDATE economy_items SET owner_id=$2,state='owned' WHERE id=$1 AND world_id=$3 AND state='system'",[a.item_id,a.leader_id,x.world]);if(!r.rowCount)reject("拍卖装备状态异常");}
  else await issue(c,x,a.name,a.leader_id);
  await c.query("UPDATE economy_auctions SET state='sold' WHERE id=$1",[a.id]);
 }else await c.query("UPDATE economy_auctions SET state='unsold' WHERE id=$1",[a.id]);
}
async function expire(c:C,x:Context){
 for(const a of (await c.query("SELECT * FROM economy_auctions WHERE world_id=$1 AND state='open' AND closes_at<=now() ORDER BY id",[x.world])).rows)await settle(c,x,a);
}
export async function prepareFormalEconomy(c:C,world:string,clubs:Context["clubs"]){
 const x:Context={world,club:clubs[0].id,clubs,period:1};await init(c,x);await expire(c,x);
}
export async function rotateFormalShop(c:C,world:string,clubs:Context["clubs"],relic:boolean){
 const x:Context={world,club:clubs[0].id,clubs,period:Number((await one(c,"UPDATE economy_worlds SET period=period+1 WHERE world_id=$1 RETURNING period",[world])).period)};
 const names=[...rotation(world,x.period,"精工"),...rotation(world,x.period,"特性")];
 for(const n of names)await c.query("INSERT INTO economy_stock(world_id,period,name,remaining) VALUES($1,$2,$3,1)",[world,x.period,n]);
 await openAuction(c,x,auctionChoice(world,x.period,names));
 if(relic){const items=(await c.query("SELECT i.name,i.id,i.state,EXISTS(SELECT 1 FROM economy_auctions a WHERE a.item_id=i.id AND a.state='open') AS auction_open FROM economy_items i WHERE i.world_id=$1 AND i.relic AND i.state<>'destroyed'",[world])).rows;const choice=availableRelic(world,x.period,items);if(choice)await openAuction(c,x,choice.name,choice.id??await issue(c,x,choice.name,null));}
}
async function own(c:C,x:Context,id:unknown){
 if(!uuid(id))return reject("装备编号无效");
 const a=await one(c,"SELECT * FROM economy_items WHERE id=$1 AND world_id=$2 AND owner_id=$3 AND state='owned'",[id,x.world,x.club]);if(!a)return reject("装备不属于本俱乐部");
 if(await one(c,"SELECT item_id FROM formal_gear_315 WHERE item_id=$1",[id]))return reject("装备已绑定英雄，请先卸下");
 if(await one(c,"SELECT id FROM economy_listings WHERE item_id=$1 AND state='open'",[id]))return reject("装备已挂牌，先取消交易");
 return a;
}
const actions=["buy","upgrade","modify","sell","salvage","forge","bid","pass","list","cancel","accept"];
async function mutate(c:C,x:Context,b:Record<string,any>){
 const action=b.action;
 if(action==="buy"){
  const r=itemRule(String(b.name));if(r.relic)reject("遗物不在普通商店出售");
  if(r.quality!=="制式"){
   const result=await c.query("UPDATE economy_stock SET remaining=remaining-1 WHERE world_id=$1 AND period=$2 AND name=$3 AND remaining>0 RETURNING remaining",[x.world,x.period,r.name]);if(!result.rowCount)reject("该装备已售罄或不在本期");
  }
  await change(c,x,x.club,-r.price,"商店购买",r.name);await issue(c,x,r.name,x.club);
 }else if(["upgrade","modify","sell","salvage","list"].includes(action)){
  const a=await own(c,x,b.id),r=itemRule(a.name);
  if(action==="upgrade"){
   if(a.unlocked>=3)reject("已强化至+3");const level=a.unlocked+1,fee=upgradeCost(r.price,level);
   await change(c,x,x.club,-fee,"强化",r.name+" +"+level);await c.query("UPDATE economy_items SET unlocked=$2,upgrade_paid=upgrade_paid+$3 WHERE id=$1",[a.id,level,fee]);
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
  if(r.relic&&await one(c,"SELECT id FROM economy_items WHERE world_id=$1 AND name=$2 AND state<>'destroyed'",[x.world,r.name]))reject("本世界的遗物已发行或在拍卖池");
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
 const items=(await c.query("SELECT i.id,i.name,i.unlocked,i.upgrade_paid,i.mod, l.id AS listing,g.hero AS equipped_hero,g.level AS equipped_level,g.slot AS equipped_slot FROM economy_items i LEFT JOIN formal_gear_315 g ON g.item_id=i.id LEFT JOIN economy_listings l ON l.item_id=i.id AND l.state='open' WHERE i.world_id=$1 AND i.owner_id=$2 AND i.state='owned' ORDER BY i.name,i.id",[x.world,x.club])).rows.map(r=>({...r,upgrade_paid:Number(r.upgrade_paid)}));
 const listings=(await c.query("SELECT l.id,l.seller_id,l.price,i.name,i.unlocked,i.mod FROM economy_listings l JOIN economy_items i ON i.id=l.item_id WHERE l.world_id=$1 AND l.state='open' ORDER BY l.id",[x.world])).rows.map(r=>({...r,price:Number(r.price)}));
 const auctions=(await c.query("SELECT id,name,base,high,leader_id,passed,closes_at,state FROM economy_auctions WHERE world_id=$1 AND (period=$2 OR state='open') ORDER BY name",[x.world,x.period])).rows.map(r=>({...r,base:Number(r.base),high:Number(r.high)}));
 const occupied=(await c.query("SELECT name FROM economy_items WHERE world_id=$1 AND relic AND state<>'destroyed'",[x.world])).rows.map(r=>r.name);
 const ledger=(await c.query("SELECT id,action,detail,amount,balance,created_at FROM economy_ledger WHERE club_id=$1 ORDER BY id DESC LIMIT 100",[x.club])).rows.map(r=>({...r,amount:Number(r.amount),balance:Number(r.balance)}));
 return {club:x.club,clubs:x.clubs,period:x.period,balance,frozen,available:balance-frozen,draft:wallet.draft,materials,stock,items,listings,auctions,occupied,ledger};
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
   await init(c,x);await expire(c,x);
   if(q.method==="POST"){
    const b=q.body;if(!b||typeof b!=="object"||!uuid(b.requestId)||!actions.includes(b.action))reject("无效经营请求");
    const fp=fingerprint(b),existing=await one(c,"SELECT fingerprint FROM economy_requests WHERE club_id=$1 AND request_id=$2",[x.club,b.requestId]);
    if(existing){if(existing.fingerprint!==fp)reject("请求号已被其他操作使用");}
    else{await mutate(c,x,b);await c.query("INSERT INTO economy_requests(club_id,request_id,fingerprint) VALUES($1,$2,$3)",[x.club,b.requestId,fp]);}
   }
   const data=await snapshot(c,x);await c.query("COMMIT");return r.json(data);
  }catch(e){await c.query("ROLLBACK");if(e instanceof Rejected||e instanceof Error&&["装备不存在","金额必须为非负数，最多两位小数","金额超限"].includes(e.message))return r.status(422).json({error:e.message});throw e;}
  finally{c.release();}
 };
}
