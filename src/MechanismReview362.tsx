import React,{useEffect,useState,lazy,Suspense} from "react";
const MechanismSandbox363=lazy(()=>import("./MechanismSandbox363"));
const EquipmentMechanism364=lazy(()=>import("./EquipmentMechanism364"));
type Rate={games:number;wins:number;losses:number;unfinished:number};
type Count={wolfActive:number;ownerActive:number;windMarked:number;fortActive:number;wallCasts:number;scanCasts:number};
type Duel=Rate&{mode:string;hero:string;variant:string;label:string;levels:(Rate&{lv:number})[];changed:number;counts:Count};
type Report={version:string;games:number;settled:number;unfinished:number;duels:Duel[];team:{variant:string;label:string;format:number;games:number;settled:number;changed:number;benchAppearances:number;heroes:(Rate&{id:number})[];counts:Count}[];gear:{effect:string;items:string;status:string;contract:string}[];limits:string};
const rate=(r:Rate)=>r.wins+"/"+r.games;
const names:Record<number,string>={1:"闻骨",2:"听风",12:"机枢"};
export default function MechanismReview362(){
 const [d,D]=useState<Report|null>(null),[err,E]=useState(""),[mode,M]=useState("bone"),[format,F]=useState(3),[sandbox,B]=useState(false),[gear,G]=useState(false);
 useEffect(()=>{let live=true;fetch("/mechanism362.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error("机制报告读取失败");return r.json()}).then(x=>{if(live)D(x)}).catch(e=>{if(live)E(e.message)});return()=>{live=false}},[]);
 if(!d)return <article>{err?<p role="alert">{err}</p>:<p>读取 V3.0.62 机制专项报告…</p>}</article>;
 const rows=d.duels.filter(x=>x.mode===mode);
 return <>
 {gear&&<Suspense fallback={<article>加载装备沙盘…</article>}><EquipmentMechanism364 close={()=>G(false)}/></Suspense>}
 <article><div className="review-heading357"><div><h2>V3.0.64 · 装备机制专项</h2><p>冰滑、韧性实战候选；聚能、救援基础契约演示。</p></div><button onClick={()=>G(true)}>打开装备机制沙盘</button></div></article>
 {sandbox&&<Suspense fallback={<article>加载机制验证沙盘…</article>}><MechanismSandbox363 close={()=>B(false)}/></Suspense>}
 <article><div className="review-heading357"><div><h2>V3.0.63 · 机制验证沙盘</h2><p>本地双人轮流操作 · 当前规则 / 候选规则 · 不写入存档</p></div><button onClick={()=>B(true)}>打开机制验证沙盘</button></div></article>
 <article><h2>V3.0.62 · 英雄机制专项</h2><div className="review-stats357"><article><small>候选与参考对局</small><strong>{d.games}</strong></article><article><small>自然决胜</small><strong>{d.settled}</strong></article><article><small>未决</small><strong>{d.unfinished}</strong></article><article><small>正式战斗规则</small><strong>未改动</strong></article></div><p>所有新机制仅在离线隔离引擎测试；尚待确认，不影响英雄、装备、永久资产或正式赛事。</p></article>
 <article><div className="review-heading357"><h2>英雄机制对照</h2><label>英雄 <select aria-label="机制英雄" value={mode} onChange={e=>M(e.target.value)}><option value="bone">闻骨</option><option value="wind">听风</option><option value="mechanic">机枢</option></select></label></div>
 <div className="match-report-scroll"><table className="balance-table"><thead><tr><th>方案</th><th>合计胜场</th><th>Lv.2</th><th>Lv.8</th><th>未决</th><th>胜方变化</th></tr></thead><tbody>{rows.map(x=><tr key={x.variant}><td>{x.label}</td><td>{rate(x)}</td>{x.levels.map(l=><td key={l.lv}>{rate(l)}</td>)}<td>{x.unfinished}</td><td>{x.changed}</td></tr>)}</tbody></table></div>
 <h3>实际事件记录</h3><div className="match-report-scroll"><table className="balance-table"><thead><tr><th>方案</th>{mode==="bone"?<><th>狼主动打击</th><th>本体主动打击</th></>:mode==="wind"?<><th>侦察施放</th><th>标记普攻</th></>:<><th>路障施放</th><th>邻墙普攻</th></>}</tr></thead><tbody>{rows.map(x=><tr key={x.variant}><td>{x.label}</td>{mode==="bone"?<><td>{x.counts.wolfActive}</td><td>{x.counts.ownerActive}</td></>:mode==="wind"?<><td>{x.counts.scanCasts}</td><td>{x.counts.windMarked}</td></>:<><td>{x.counts.wallCasts}</td><td>{x.counts.fortActive}</td></>}</tr>)}</tbody></table></div></article>
 <article><div className="review-heading357"><h2>带替补团战对照</h2><label>赛制 <select aria-label="机制赛制" value={format} onChange={e=>F(Number(e.target.value))}><option value={3}>3V3</option><option value={5}>5V5</option></select></label></div><p>胜场统计为包含该英雄（含替补）的队伍，不是该英雄独立贡献。</p><div className="match-report-scroll"><table className="balance-table"><thead><tr><th>方案</th><th>决胜</th>{[1,2,12].map(i=><th key={i}>{names[i]}方胜</th>)}<th>替补行动人次</th><th>胜方变化</th></tr></thead><tbody>{d.team.filter(t=>t.format===format).map(t=><tr key={t.variant}><td>{t.label}</td><td>{t.settled}/{t.games}</td>{t.heroes.map(h=><td key={h.id}>{rate(h)}</td>)}<td>{t.benchAppearances}</td><td>{t.changed}</td></tr>)}</tbody></table></div></article>
 <article className="review-warning357"><h2>装备特效 · 待确认的基础契约</h2>{d.gear.map(g=><div className="review-change357" key={g.effect}><b>{g.effect} · {g.items}</b><span>{g.status}：{g.contract}</span></div>)}<p>正式战斗仍待接入；上方装备机制沙盘可以独立验证候选规则。</p></article>
 <article><h2>测试边界</h2><p>{d.limits}</p><a href="/mechanism362.json" download="mechanism362.json">下载完整结构化结果</a></article>
 </>;
}
