import React,{useEffect,useRef,useState} from "react";
import {ModuleHeader,ClubIcon} from "./ClubVisual";
import {Workspace,WorkspaceTabs} from "./ModuleWorkspace";
import type {Journey370,JourneyTarget} from "./seasonJourney370";
import "./desk370.css";
const tabs=["12英雄测试赛季","永久俱乐部"] as const;
const stepName={done:"已完成",current:"进行中",waiting:"未开始",locked:"未开放"};
export default function SeasonDesk370({world,api,exit,navigate}:{world:any;api:(path:string)=>Promise<any>;exit:()=>void;navigate:(t:JourneyTarget)=>void}){
 const [tab,T]=useState<string>(tabs[0]),[d,D]=useState<any>(null),[error,E]=useState(""),[busy,B]=useState(true);
 const sequence=useRef(0),inFlight=useRef(false);
 useEffect(()=>{
  let live=true;
  async function refresh(){if(inFlight.current||!live||document.hidden)return;inFlight.current=true;const n=++sequence.current;B(true);
   try{const next=await api("worlds/"+world.id+"/club-overview");if(live&&n===sequence.current){D(next);E("")}}
   catch(e){if(live&&n===sequence.current)E((e as Error).message)}
   finally{inFlight.current=false;if(live&&n===sequence.current)B(false)}
  }
  void refresh();const timer=setInterval(refresh,5000);window.addEventListener("focus",refresh);window.addEventListener("online",refresh);document.addEventListener("visibilitychange",refresh);
  return()=>{live=false;sequence.current++;clearInterval(timer);window.removeEventListener("focus",refresh);window.removeEventListener("online",refresh);document.removeEventListener("visibilitychange",refresh)}
 },[world.id,api]);
 const permanent=tab===tabs[1],j:Journey370|undefined=d?.journey?.[permanent?"permanent":"trial"];const target=j?.next.target;
 const route=permanent?"permanent":"recruit",season=permanent?"formal":"season",review=permanent?"formalReview":"review";
 const fmt=(v:number|null)=>v==null?"—":String(v);
 return <main className="economy-screen module-shell337 season-desk370"><ModuleHeader title={(d?.club??world.club)+" · 赛季运营日程"} subtitle={world.name+" · 进度与经营导航"} kind="flag" slot={world.slot} identity={d?.identity??world.identity} exit={exit} back="返回总部"/>
 <WorkspaceTabs items={tabs} active={tab} select={T} label="运营日程模式"/>
 {error&&<p role="alert">读取进度失败：{error}。当前显示上次已读取的记录，进入业务页面后以服务器状态为准。</p>}
 <Workspace view={tab} className="desk-workspace370">
 {!j?<p role="status">{busy?"读取真实赛季进度…":"暂未取得赛季进度，请稍后重试"}</p>:<>
 <section className="desk-hero370"><div><small>{j.formalLocked?"永久管理 · 正式赛事未开放":"第 "+j.number+" 赛季 · "+(permanent?"正式赛事":"独立测试")}</small><h2>{j.next.title}</h2><p>{j.next.detail}</p>{j.deadline!==null&&<p className="desk-deadline370">存档中的截止时间：{new Date(j.deadline).toLocaleString("zh-CN")}{j.deadline<=Date.now()?" · 已到期，进入选秀核对最新结算":""}</p>}</div>{target&&<button className="club-primary" onClick={()=>navigate(target)}>前往处理</button>}</section>
 <section className="desk-stats370" aria-label="赛季实际进度">{[[j.owned+" / 7","己方英雄"],[j.signed+" / 12","全世界签约"],[j.completed===null?"未开放":j.completed+" / 10","常规赛"],[fmt(j.points),"己方积分"]].map(([value,label])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</section>
 <section className="desk-steps370" aria-label="赛季里程碑">{j.steps.map(s=><article key={s.id} data-state={s.status}><div><strong>{s.label}</strong><small>{stepName[s.status]}</small></div><p>{s.detail}</p></article>)}</section>
 <div className="desk-bottom370"><section><h2>赛程</h2>{j.formalLocked?<p>正式比赛仍未开放。这里不会展示或推测未开放赛程。</p>:j.fixtures.length===0?<p>双方确认开季后，公布真实赛程。</p>:<div className="desk-fixtures370">{j.fixtures.map(f=><div key={f.id} data-active={f.active} data-result={f.result===undefined?"pending":f.result===world.slot?"win":f.result===0?"draw":"loss"}><small>{f.extra?"加赛":"第 "+f.id+" 场"} · {f.active?"进行中":f.result===undefined?"待赛":f.result===0?"平局":f.result===world.slot?"胜利":"失利"}</small><strong>{f.format}V{f.format}</strong></div>)}</div>}{!j.formalLocked&&<button onClick={()=>navigate(season)}>进入赛事中心</button>}</section>
 <section><h2>俱乐部管理</h2><div className="desk-actions370"><button onClick={()=>navigate(permanent?"careerPermanent":"careerTrial")}>俱乐部数据中心</button><button onClick={()=>navigate(route)}><ClubIcon kind="book"/>{permanent?"永久英雄管理":"测试选秀与培养"}</button>{permanent&&<><button onClick={()=>navigate("warehouse")}><ClubIcon kind="forge"/>永久装备仓库</button><button onClick={()=>navigate("trade")}><ClubIcon kind="market"/>组合交易</button><p>经验达标待升级：{j.experienceReady??0} 人。培养与交易仍由原管理页面确认。</p></>}{!j.formalLocked&&<button disabled={!j.fixtures.some(f=>f.result!==undefined)} onClick={()=>navigate(review)}><ClubIcon kind="book"/>已完成对局复盘</button>}<button onClick={()=>navigate("identity")}><ClubIcon kind="trophy"/>荣誉殿堂</button></div><small>{permanent?"正式赛季状态与独立测试分开。":"本页所有进度仅来自独立12英雄测试赛季。"}</small></section></div>
 <p className="desk-asof370">进度只读 · {new Date(d.asOf).toLocaleString("zh-CN")} {busy?" · 更新中…":""} · 不自动开赛、发奖或消耗资产</p>
 </>}
 </Workspace></main>;
}
