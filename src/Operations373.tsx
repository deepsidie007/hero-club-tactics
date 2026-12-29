import React from "react";
import {preparationStatus373,type Todo373} from "./operations373";
import type {JourneyTarget} from "./seasonJourney370";
import "./operations373.css";
const status={action:"待处理",waiting:"等待中",info:"提醒"};
export function ClubTodos373({tasks,asOf,open}:{tasks:Todo373[];asOf:number;open:(target:JourneyTarget)=>void}){
 return <section className="campus-panel333 todo373"><header><h2>待办与提醒</h2><small>{tasks.filter(t=>t.status==="action").length} 项待处理</small></header>
 {tasks.length?tasks.map(t=><div key={t.id} className="todo373-item" data-status={t.status}>
 <div><span className="todo373-status">{status[t.status]}</span><small>{t.mode==="trial"?"独立测试":"永久俱乐部"}</small></div><strong>{t.title}</strong><p>{t.detail}</p>{t.deadline!==undefined&&<small>记录截止：{new Date(t.deadline).toLocaleString("zh-CN")}</small>}{t.target&&<button onClick={()=>open(t.target!)}>{t.status==="action"?"前往处理":"查看详情"}</button>}
 </div>):<p>当前暂无待办。</p>}
 <small>按真实存档生成 · {new Date(asOf).toLocaleTimeString("zh-CN")} · 不自动提交或扣费</small>
 </section>;
}
export function ReadyStatus373({data,busy,refresh}:{data:any;busy:boolean;refresh:()=>void}){
 const s=preparationStatus373(data);if(!s)return null;
 return <section className="ready373" aria-label="双人赛事进度"><header><div><b>{s.label}</b><small> · {s.kind==="action"?"待处理":"等待或查看"}</small></div><button disabled={busy} onClick={refresh}>刷新赛事状态</button></header>
 <div className="ready373-players" role="status"><span>{s.local}</span><span>{s.remote}</span></div><p>{s.detail}</p></section>;
}
