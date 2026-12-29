import React,{useEffect,useRef,useState} from "react";
import {ModuleHeader} from "./ClubVisual";
import {Workspace,WorkspaceTabs} from "./ModuleWorkspace";
import {roster} from "./hex";
import {heroImage} from "./BattleEffects";
import {summarizeCareer372,type CareerCenter,type CareerMode,type HeroCareerStats} from "./careerCenter372";
import type {Format} from "./season";
import "./career372.css";
const name=(id:number)=>roster[id]?.name??"英雄 "+id;
const result={win:"胜",draw:"平",loss:"负"};
const role={starter:"首发",substitute:"替补出场",unknown:"未知"};
const pct=(a:number,b:number)=>b?Math.round(a/b*100)+"%":"—";
const num=(v:number)=>Math.round(v*100)/100;
type Data=CareerCenter&{club:string;world:string;clubs:{slot:number;name:string}[]};
type Props={world:any;api:(p:string)=>Promise<any>;exit?:()=>void;mode?:CareerMode;fixed?:boolean};
const metrics=[["伤害","damage"],["承伤","taken"],["治疗","healing"],["击杀","kills"],["阵亡","deaths"],["祭坛占领轮","altarRounds"],["祭坛得分轮","scoringRounds"]] as const;
function MetricValue({h,k}:{h:HeroCareerStats;k:typeof metrics[number][1]}){
 const altar=k==="altarRounds"||k==="scoringRounds",total=altar?h.altarMatches:h.matches,reported=altar?h.altarReported:h.reported;
 return <>{reported?num(h.metric[k]):"—"}{reported>0&&reported<total&&<small title="部分完整报告"> ({reported}/{total})</small>}</>;
}
export default function CareerCenter372({world,api,exit,mode:initial="trial",fixed=false}:Props){
 const [mode,M]=useState<CareerMode>(initial),[data,D]=useState<Data|null>(null),[err,E]=useState(""),[busy,B]=useState(true),[season,S]=useState<number|null>(null),[format,F]=useState<Format|null>(null),[hero,H]=useState<number|null>(null);
 const seq=useRef(0);
 async function refresh(m:CareerMode){const n=++seq.current;B(true);E("");try{const x=await api("worlds/"+world.id+"/career-center?mode="+m);if(n===seq.current)D(x)}catch(e){if(n===seq.current)E((e as Error).message)}finally{if(n===seq.current)B(false)}}
 useEffect(()=>{D(null);S(null);F(null);H(null);void refresh(mode);return()=>{seq.current++}},[world.id,mode]);
 const d=data?.mode===mode?data:null,v=d?summarizeCareer372(d,season,format):null,selected=v?.heroStats.find(h=>h.id===hero),owner=d?.current.find(h=>h.id===hero),ownIds=new Set(d?.current.map(h=>h.id)??[]);
 const club=(side:number)=>d?.clubs.find(c=>c.slot===side+1)?.name??"俱乐部 "+(side+1);
 const body=<div className="career372">
 {!fixed&&<WorkspaceTabs items={["12英雄测试赛季","永久俱乐部"]} active={mode==="trial"?"12英雄测试赛季":"永久俱乐部"} select={v=>M(v==="永久俱乐部"?"permanent":"trial")} label="数据中心模式"/>}
 <article className="career372-filter"><div><h2>俱乐部数据中心</h2><p>{mode==="trial"?"独立测试数据 · 不计永久履历":"永久俱乐部 · 不混入测试比赛"}</p></div><button disabled={busy} onClick={()=>refresh(mode)}>{busy?"读取中…":"刷新数据"}</button></article>
 {err&&<p role="alert">读取失败：{err}</p>}{!d||!v?<p role="status">{busy?"读取真实生涯记录…":"暂无可读取数据"}</p>:<>
 {d.formalLocked&&<p className="career372-note">正式赛事仍未开放。仅展示本队永久签约、装备、培养及已有结算档案；不会创建或模拟正式赛事。</p>}
 <article className="career372-controls"><label>赛季 <select aria-label="数据赛季" value={season??"all"} onChange={e=>{S(e.target.value==="all"?null:Number(e.target.value));H(null)}}><option value="all">全部赛季</option>{d.seasons.slice().reverse().map(s=><option key={s.number} value={s.number}>第 {s.number} 季{s.archived?"（归档）":""}</option>)}</select></label><label>赛制 <select aria-label="数据赛制" value={format??"all"} onChange={e=>{F(e.target.value==="all"?null:Number(e.target.value) as Format);H(null)}}><option value="all">全部赛制</option>{[1,3,5].map(n=><option key={n} value={n}>{n}V{n}</option>)}</select></label></article>
 <div className="career372-cards">{[["常规赛",v.regular],["胜场",v.wins],["胜率",pct(v.wins,v.regular)],["平 / 负",v.draws+" / "+v.losses],["加赛",v.extra],["出场名单覆盖",v.knownRoster+"/"+v.regular]].map(([label,value])=><article key={label}><small>{label}</small><strong>{value}</strong></article>)}</div>
 <article><h3>当前筛选 · 统计领先英雄</h3><div className="career372-awards">{([["胜场","wins"],["伤害","damage"],["治疗","healing"],["祭坛占领轮","altarRounds"]] as const).map(([label,k])=>{const x=v.leaders[k];return <section key={k}><small>{label}</small><b>{x?num(x.value):"—"}</b><span>{x?x.ids.map(name).join("、"):"无正值或覆盖不足"}</span></section>})}</div><small>同值并列；完整数据才比较，赛季未完时为阶段统计，不发放荣誉或额外奖励。</small></article>
 <article><h3>英雄出场与贡献</h3><p>常规赛与加赛分开；胜率 = 常规赛胜场 / 出场。仅计该英雄效力本俱乐部期间的比赛。</p>
 {!v.heroStats.length?<p>尚无签约英雄或已结算出场。</p>:<div className="career372-scroll"><table className="career372-table"><thead><tr><th>英雄</th><th>出场</th><th>首发 / 替补</th><th>胜率</th><th>加赛</th><th>伤害</th><th>治疗</th><th>祭坛轮</th><th>完整报告</th></tr></thead><tbody>{v.heroStats.map(h=><tr key={h.id}><td><button aria-pressed={hero===h.id} onClick={()=>H(h.id)}><img src={heroImage(h.id)} alt=""/><span>{name(h.id)}<small>{ownIds.has(h.id)?"现役":"曾效力"}</small></span></button></td><td>{h.matches}</td><td>{h.starts} / {h.substitutes}{h.unknownRole>0?" · 未知 "+h.unknownRole:""}</td><td>{pct(h.wins,h.matches)}</td><td>{h.extra}</td><td><MetricValue h={h} k="damage"/></td><td><MetricValue h={h} k="healing"/></td><td><MetricValue h={h} k="altarRounds"/></td><td>{h.reported}/{h.matches}</td></tr>)}</tbody></table></div>}
 <small>老存档缺失或非完整报告不补零；括号表示有数据的场次/应有场次。祭坛指标只统计3V3和5V5。召唤狼不列为职业英雄。</small></article>
 {selected&&<article className="career372-selected"><header><img src={heroImage(selected.id)} alt=""/><div><h3>{name(selected.id)} · 生涯详情</h3><p>{owner?"当前本队成员 · Lv."+owner.level:"曾效力本俱乐部（不读取其当前私人配装）"}</p></div><button onClick={()=>H(null)}>收起</button></header>
 <div className="career372-cards">{metrics.map(([label,k])=><section key={k}><small>{label}</small><strong><MetricValue h={selected} k={k}/></strong></section>)}</div>
 <h4>跨赛季表现（本俱乐部）</h4><div className="career372-trend">{d.seasons.map(s=>({s,h:summarizeCareer372(d,s.number,format).heroStats.find(h=>h.id===selected.id)})).filter(x=>x.h&&(x.h.matches||x.h.extra)).map(({s,h})=><section key={s.number}><span>第 {s.number} 季</span><div className="career372-bar"><span style={{width:pct(h!.wins,h!.matches)==="—"?"0%":pct(h!.wins,h!.matches)}}/></div><b>{h!.wins}/{h!.matches} 胜</b><small>报告 {h!.reported}/{h!.matches} · 加赛 {h!.extra}</small></section>)}</div><h4>逐场记录</h4>{v.rows.filter(m=>m.appearances.some(a=>a.id===selected.id)).length?v.rows.filter(m=>m.appearances.some(a=>a.id===selected.id)).slice().reverse().map(m=>{const a=m.appearances.find(a=>a.id===selected.id)!;return <div className="career372-line" key={m.season+":"+m.fixture}><b>第{m.season}季 · {m.fixture}场</b><span>{m.format}V{m.format} · {role[a.role]} · {result[m.outcome]}{m.extra?" · 加赛":""}</span><span>{a.metric?"伤害 "+num(a.metric.damage)+" / 治疗 "+num(a.metric.healing):"完整报告不可用"}{a.xp!==null?" · +"+a.xp+" XP":""}</span></div>}):<p>当前筛选暂无出场。</p>}
 {owner&&<><h4>当前装备（非历史快照）</h4><p>{owner.gear.length?owner.gear.map(g=>g.name+" +" +g.level).join("、"):"未穿戴装备"}</p><h4>签约及转会履历</h4>{owner.history.length?owner.history.map((x,i)=><p key={i}>{new Date(x.at).toLocaleDateString("zh-CN")} · {club(x.side)} · {i===0?"选秀":x.exchangeHero!==undefined?"英雄互换 "+name(x.exchangeHero):"转会"} · {x.price} G{x.cash!==undefined&&x.cash>0?" · 补差 "+x.cash+" G":""}</p>):<p>暂无履历。</p>}
 {owner.growth&&<><h4>永久培养履历</h4><p>累计 {owner.growth.total} XP · 比赛获得 {owner.growth.earned} XP · 旧等级承认 {owner.growth.legacy} XP</p>{owner.upgrades?.length?owner.upgrades.slice().reverse().map((x,i)=><p key={i}>{new Date(x.at).toLocaleDateString("zh-CN")} · {club(x.club)} · Lv.{x.from} → Lv.{x.to} · {x.upgradeCost} G</p>):<p>暂无已记录升级事件。</p>}</>}</>}</article>}
 <article><h3>赛季档案与赛事收入</h3>{d.seasons.filter(s=>season===null||season===s.number).slice().reverse().map(s=><section className="career372-season" key={s.number}><header><b>第 {s.number} 季</b><span>{s.archived?"已归档":"当前赛季"} · {s.champion===null?"未结算":s.champion===0?"并列冠军":s.champion===d.side+1?"冠军":"亚军"}</span><strong>{s.points} 分 · {s.wins} 胜</strong></header>{s.income.length?<div>{s.income.map(x=><span key={x.reason}>{x.reason} +{num(x.amount)} G</span>)}</div>:<p>暂无已记录赛季收入。</p>}</section>)}{!d.seasons.length&&<p>尚未开启赛季。</p>}<small>档案和收入按完整赛季统计，不受赛制筛选影响；非钱包余额或全部经营流水。</small></article>
 </>}
 </div>;
 return exit?<main className="economy-screen module-shell337 career372-screen"><ModuleHeader title={(d?.club??world.club)+" · 数据中心"} subtitle={world.name+" · 英雄职业生涯"} kind="trophy" slot={world.slot} identity={world.identity} exit={exit} back="返回总部"/><Workspace>{body}</Workspace></main>:body;
}
