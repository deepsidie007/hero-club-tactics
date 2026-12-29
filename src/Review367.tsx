import React,{useState} from "react";
import {roster} from "./hex";
import {heroImage} from "./BattleEffects";
import {analyzeHistory,reviewAdvice,winRate,apRate} from "./review367";
import type {Fixture,Format} from "./season";
import type {TacticalReport,ActionKind} from "./matchStats";
import "./review367.css";
const name=(id:number)=>roster[id]?.name??"未知英雄";
const pct=(n:number|undefined)=>n===undefined?"—":n+"%";
const avg=(n:number,d:number)=>d?(n/d).toFixed(1):"—";
const labels:Record<ActionKind,string>={move:"移动",attack:"普攻",skill:"核心技能",branch4:"四级技能",branch6:"六级技能",branch8:"八级技能",gear:"装备主动",interact:"机关",burrow:"洞口",swap:"轮换",end:"结束行动"};
export function TacticalBreakdown({data,onReplay}:{data?:TacticalReport;onReplay?:(revision:number)=>void}){
 if(!data)return <article className="review367"><h3>行动效率</h3><p>该比赛没有 V3.0.67 行动统计，不以零值填充。</p></article>;
 return <article className="review367"><h3>行动效率与技能使用</h3>{data.fromRevision>0&&<p role="status">仅统计续局后新增操作（自操作 {data.fromRevision+1} 起）</p>}<p className="review-note">AP投入率 = 实际支付AP ÷（实际支付AP + 主动结束时放弃AP）。不计眩晕、强制退出或胜负中断的剩余AP，返还AP不冲抵已支付成本；不是胜率或操作评分。</p>
 <div className="review-scroll"><table><thead><tr><th>英雄</th><th>AP消耗</th><th>主动放弃</th><th>投入率</th><th>实际移动格</th><th>操作 / AP分类</th></tr></thead><tbody>{data.heroes.map(h=><tr key={h.id}><th><img src={heroImage(h.id)} alt=""/>{name(h.id)} · {h.side===1?"蓝":"红"}</th><td>{h.spent}</td><td>{h.unused}</td><td>{pct(apRate(h.spent,h.unused))}</td><td>{h.steps}</td><td>{Object.entries(h.actions).map(([k,v])=><span className="review-chip" key={k}>{labels[k as ActionKind]} {v}次 · {h.costs[k as ActionKind]??0}AP</span>)}</td></tr>)}</tbody></table></div>
 <h3>祭坛得分时间线</h3>{data.scoreMoments.length?<div className="review-moments">{data.scoreMoments.map(m=><button key={m.round+":"+m.revision} disabled={!onReplay} onClick={()=>onReplay?.(m.revision)}><small>第{m.round}轮 · 操作{m.revision}</small><strong>{m.score.join(" : ")}</strong><span>{m.side===1?"蓝方":"红方"}得分 {onReplay?"· 查看录像":""}</span></button>)}</div>:<p>覆盖范围内无祭坛得分（1V1不使用祭坛）。</p>}</article>
}
type Props={current:{number:number;fixtures:Fixture[]};archive:{number:number;fixtures:Fixture[]}[];side:0|1;onReport:(season:number,fixture:Fixture)=>void};
export default function Review367({current,archive,side,onReport}:Props){
 const [season,S]=useState<number|undefined>(),[format,F]=useState<Format|undefined>(),[extra,X]=useState(false);
 const d=analyzeHistory(current,archive,side,{season,format,includeExtra:extra});
 return <div className="review367"><article><h2>对局复盘与战术数据</h2><div className="review-filters"><label>赛季 <select value={season??""} onChange={e=>S(e.target.value?Number(e.target.value):undefined)}><option value="">全部赛季</option>{d.seasons.map(n=><option value={n} key={n}>第{n}季</option>)}</select></label><label>赛制 <select value={format??""} onChange={e=>F(e.target.value?Number(e.target.value) as Format:undefined)}><option value="">全部</option>{[1,3,5].map(n=><option key={n} value={n}>{n}V{n}</option>)}</select></label><label><input type="checkbox" checked={extra} onChange={e=>X(e.target.checked)}/> 包含加赛</label></div>
 <div className="review-kpis">{[["已结算",d.totals.matches],["胜 / 平 / 负",d.totals.wins+" / "+d.totals.draws+" / "+d.totals.losses],["胜率",pct(winRate(d.totals))],["完整行动记录",d.tacticalCoverage+" / "+d.totals.matches]].map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div><p className="review-note">仅使用本世界已结算比赛；跨赛季归档去重，测试与正式数据独立。完整基础统计 {d.basicCoverage}/{d.totals.matches}。</p></article>
 <article><h3>阵容胜率</h3><p className="review-note">新版按锁定首发分组，旧版仅按实际出场组合（不混合计算）。少量样本仅供参考。</p><div className="review-scroll"><table><thead><tr><th>组合</th><th>赛制</th><th>记录口径</th><th>场次</th><th>胜/平/负</th><th>胜率</th></tr></thead><tbody>{d.lineups.map(g=><tr key={g.kind+g.format+":"+g.ids.join(",")}><th>{g.ids.map(name).join("、")}</th><td>{g.format}V{g.format}</td><td>{g.kind==="starters"?"锁定首发":"实际出场"}</td><td>{g.matches}{g.matches<5?" · 样本少":""}</td><td>{g.wins}/{g.draws}/{g.losses}</td><td>{pct(winRate(g))}</td></tr>)}</tbody></table>{!d.lineups.length&&<p>暂无出场记录。</p>}</div></article>
 <article><h3>英雄表现 · 本俱乐部历史出场</h3><div className="review-scroll"><table><thead><tr><th>英雄</th><th>出场</th><th>胜率</th><th>完整统计</th><th>场均伤害</th><th>场均承伤</th><th>场均治疗</th><th>场均得分轮</th><th>AP投入率</th></tr></thead><tbody>{d.heroes.map(h=><tr key={h.id}><th><img src={heroImage(h.id)} alt=""/>{name(h.id)}</th><td>{h.matches}</td><td>{pct(winRate(h))}</td><td>{h.reports}/{h.matches}</td><td>{avg(h.damage,h.reports)}</td><td>{avg(h.taken,h.reports)}</td><td>{avg(h.healing,h.reports)}</td><td>{avg(h.scoring,h.reports)}</td><td>{pct(apRate(h.spent,h.unused))} ({h.tacticalMatches}场)</td></tr>)}</tbody></table></div></article>
 <article><h3>训练建议</h3>{reviewAdvice(d).map(a=><p key={a}>{a}</p>)}</article>
 <article><h3>比赛档案</h3>{d.matches.length?d.matches.map(({season,fixture:f})=><div className="review-match" key={season+":"+f.id}><span>第{season}季 · 第{f.id}场 · {f.format}V{f.format}{f.extra?" 加赛":""}</span><b>{f.result===0?"平局":f.result===side+1?"胜":"负"} · {f.score?.join(" : ")??"—"}</b><button onClick={()=>onReport(season,f)}>复盘</button></div>):<p>还没有已结算比赛。</p>}</article></div>;
}
