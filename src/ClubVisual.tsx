import React from "react";
export const clubArt="/art/v330/";
const slots:Record<string,string>={武器:"weapon",头盔:"helmet",胸甲:"armor",鞋:"boots",戒指:"ring",饰品:"charm"};
export const slotArt=(slot:string)=>slots[slot]??"charm";
export function ClubIcon({kind,className=""}:{kind:string;className?:string}){return <img className={"club-icon pixel-art "+className} src={clubArt+kind+".png"} alt="" aria-hidden="true"/>}
export function Crest({slot,className=""}:{slot?:number;className?:string}){return <img className={"club-crest pixel-art "+className} src={clubArt+"crest-"+(slot===1?"a":slot===2?"b":"neutral")+".png"} alt="" aria-hidden="true"/>}
export function ModuleHeader({title,subtitle,kind,exit,back="返回俱乐部",slot}:{title:string;subtitle:string;kind:string;exit:()=>void;back?:string;slot?:number}){
 return <header className="recruit-header club-module-header"><div className="club-module-title">{slot?<Crest slot={slot}/>:<ClubIcon kind={kind}/>}<div><small>{subtitle}</small><h1>{title}</h1></div></div><button onClick={exit}>{back}</button></header>
}
export function ClubWorldCard({world:w,open,onDelete,busy=false}:{world:any;open:(g:any)=>void;onDelete?:(g:any)=>void;busy?:boolean}){
 return <article className="club-world-card" data-club-slot={w.slot}>
  <header><Crest slot={w.slot}/><div><small>{w.name} · 俱乐部 {w.slot===1?"A":"B"}</small><h2>{w.club}</h2><span className={"club-online "+(w.players===2?"ready":"")}>{w.players}/2 · {w.players===2?"双方已加入":"等待好友"}</span></div></header>
  <div className="club-world-wallet"><div><ClubIcon kind="coin"/><small>运营资金</small><strong>{w.operating} G</strong></div><div><ClubIcon kind="flag"/><small>选秀资金</small><strong>{w.draft} G</strong></div></div>
  <div className="club-world-actions">
   <button className="campus-entry333" onClick={()=>open({...w,campus:true})}><ClubIcon kind="flag"/>进入俱乐部总部</button>
   <button onClick={()=>open({...w,economy:true})}><ClubIcon kind="forge"/>进入俱乐部 · 装备经营</button>
   <button onClick={()=>open({...w,recruit:true})}><ClubIcon kind="book"/>英雄选秀 · 独立测试</button>
   <button onClick={()=>open({...w,season:true})}><ClubIcon kind="trophy"/>赛事中心 · 12英雄测试</button>
   {w.formalEnabled?<button onClick={()=>open({...w,season:true,formalSeason:true})}><ClubIcon kind="flag"/>正式赛事 · 验收候选</button>:<button onClick={()=>open({...w,recruit:true,seasonRecruit:true,formalSeason:true})}><ClubIcon kind="flag"/>永久英雄管理</button>}
   <button className="club-primary" disabled={w.players!==2} onClick={()=>open(w)}><ClubIcon kind="weapon"/>{w.players===2?"进入双河平原 · 练习战":"满两人后可练习"}</button>
  </div>
  {onDelete&&<div className="world-delete335">
   {(w.deleteMine||w.deleteOther)&&<small>{w.deleteMine?"已确认删除 · 等待好友（24小时内有效）":"好友申请删除 · 等待你确认（24小时内有效）"}</small>}
   <button disabled={busy} className="world-delete-button335" onClick={()=>onDelete(w)}>{w.deleteMine?"撤回删除申请":w.deleteOther?"处理删除申请":"删除世界"}</button>
  </div>}
 </article>
}
