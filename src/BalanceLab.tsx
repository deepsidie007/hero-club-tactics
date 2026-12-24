import {Workspace,WorkspaceTabs} from "./ModuleWorkspace";
import React,{useEffect,useState} from "react";
import {heroImage} from "./BattleEffects";
import {roster} from "./hex";
type Rate={id:number;wins:number;losses:number;unfinished:number};
type Tier={tier:number;rates:Rate[];matrix:{a:number;b:number;wins:number;losses:number;unfinished:number}[]};
type Team={format:number;tier:number;total:number;settled:number;meanRound:number;heroes:{id:number;games:number;wins:number;unfinished:number;damage:number;healing:number;scoring:number}[]};
type Change={id:number;name:string;before:Record<string,number>;after:Record<string,number>};
type Profile={wolf:{games:number;damage:number;ownerDamage:number;deaths:number};id:string;label:string;changes:Change[];tiers:Tier[];teams:Team[];total:number;settled:number};
type Data={version:string;initialProfile:string;profiles:Profile[];note:string;holdout:{policy:string;profile:string;total:number;settled:number;rates:Rate[]}[]};
const roles:Record<number,[string,string]>={
 0:["前排控制","嘲讽、击退和承伤价值应结合团战；不能只看单挑。"],
 1:["召唤法师","骸骨狼提供额外行动和攻击；重点验证召唤物基础收益。"],
 2:["远程游击","高速度、高移动、长射程；测试基础输出，并保留真人走位验证。"],
 3:["位移控制","拉推与范围禁锢更适合争夺祭坛；注意引斥球友伤。"],
 4:["突袭战士","洞穴潜行与范围路线均需验证，自动战术不能代表玩家伏击能力。"],
 5:["近战输出","高生命与攻击、反击、血怒及吸血形成持续作战优势。"],
 6:["治疗前排","输出与有效治疗并重，护盾和分摊不能仅从伤害排名推断。"],
 7:["控制治疗","冰区减速、持续治疗与水幕保护；重点观察多人作战。"],
 9:["防护战士","魔法护盾及破盾技能针对部分对手，保留克制特色。"],
 10:["突进刺客","孤立爆发及禁疗针对治疗阵；需结合选位和阵容。"],
 11:["范围法师","火场、灼烧与友伤风险影响多人作战价值。"],
 12:["地形工程师","工事分割与炮手路线；单挑基础输出偏低不代表工事无价值。"],
};
const names:Record<string,string>={hp:"HP",atk:"ATK",matk:"MATK",def:"DEF",mdef:"MDEF",mov:"MOV"};
const tierName=(n:number)=>["Lv.2 无装备","Lv.8 路线一 · 无装备","Lv.8 路线二 · 无装备"][n]??String(n);
const rate=(r?:Rate)=>r&&(r.wins+r.losses+r.unfinished)?Math.round(100*r.wins/(r.wins+r.losses+r.unfinished)):null;
export default function BalanceLab({exit}:{exit:()=>void}){
 const [data,D]=useState<Data|null>(null),[err,E]=useState(""),[profile,P]=useState(""),[tier,T]=useState(0),[hero,H]=useState(1);
 useEffect(()=>{let stop=false;fetch("/balance319.json").then(r=>{if(!r.ok)throw Error("报告未载入");return r.json()}).then(x=>{if(!stop){D(x);P(x.initialProfile)}}).catch(e=>{if(!stop)E(String(e.message))});return()=>{stop=true}},[]);
 const [view,V]=useState("单挑对照");
 const base=data?.profiles.find(x=>x.id==="baseline"),chosen=data?.profiles.find(x=>x.id===profile),bt=base?.tiers.find(t=>t.tier===tier),ct=chosen?.tiers.find(t=>t.tier===tier);
 const selected=ct?.rates.find(r=>r.id===hero),original=bt?.rates.find(r=>r.id===hero),delta=rate(selected)!-rate(original)!;
 return <main className="economy-screen module-shell337 balance-lab"><header className="recruit-header"><div><small>V3.0.19 · 独立数值实验</small><h1>英雄平衡实验室</h1></div><button onClick={exit}>返回大厅</button></header>
 <article className="module-context337"><b>生产数值保持原版 · 候选仅供审阅</b><p>以下为可复现的自动对抗结果，不等于真人胜率。每个单挑组合交换红蓝方；未决不计作平局。没有改变正式资产、比赛积分、技能规则或胜负时限。</p></article>
 {err&&<p role="alert">{err}</p>}{!data&&!err&&<p>读取实验报告中…</p>}
 {data&&chosen&&<><article className="balance-setup337"><h2>对照方案</h2><div className="balance-controls"><label>方案<select aria-label="方案" value={profile} onChange={e=>{P(e.target.value);T(0)}}>{data.profiles.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label><label>成长阶段<select aria-label="成长阶段" value={tier} onChange={e=>T(Number(e.target.value))}>{chosen.tiers.map(t=><option key={t.tier} value={t.tier}>{tierName(t.tier)}</option>)}</select></label></div>
 </article><WorkspaceTabs items={["单挑对照","团队竞技","专项复验","方案说明"]} active={view} select={V} label="平衡报告导航"/><Workspace view={view}><div hidden={view!=="方案说明"} className="module-page337"><article><h2>方案变更</h2><p>{chosen.total} 场模拟 · {chosen.settled} 场决出胜负</p>{chosen.changes.length>0?<div className="balance-changes">{chosen.changes.map(c=><div key={c.id}><img src={heroImage(c.id)} alt=""/><b>{c.name}</b>{Object.keys(c.after).map(k=><span key={k}>{names[k]??k} {c.before[k]} → {c.after[k]}</span>)}</div>)}</div>:<p>原版基准，无属性修改。</p>}</article>
 </div><div hidden={view!=="单挑对照"} className="module-page337"><article><h2>12英雄单挑对照</h2><small>点击英雄查看对阵；胜率分母包含所有模拟场次（含未决）。</small><div className="balance-heroes">{ct?.rates.map(r=>{const old=bt?.rates.find(x=>x.id===r.id);return <button key={r.id} className={"balance-hero"+(hero===r.id?" picked":"")} onClick={()=>H(r.id)} aria-pressed={hero===r.id}><img src={heroImage(r.id)} alt=""/><span><b>{roster[r.id].name}</b><small>{roles[r.id]?.[0]}</small><small>原版 {rate(old)??"—"}% · 候选 {rate(r)}%</small><i style={{width:(rate(r)??0)+"%"}}/></span></button>})}</div></article>
 {selected&&<article><h2>{roster[hero].name} · {roles[hero]?.[0]}</h2><p>{roles[hero]?.[1]}</p><p>胜 {selected.wins} / 负 {selected.losses} / 未决 {selected.unfinished} {rate(original)!==null&&<> · 相对原版 {delta>=0?"+":""}{delta} 个百分点</>}</p><div className="match-report-scroll"><table className="balance-table"><thead><tr><th>对手</th><th>原版胜/负/未决</th><th>候选胜/负/未决</th></tr></thead><tbody>{ct?.matrix.filter(x=>x.a===hero).map(x=>{const o=bt?.matrix.find(y=>y.a===hero&&y.b===x.b);return <tr key={x.b}><th>{roster[x.b].name}</th><td>{o?[o.wins,o.losses,o.unfinished].join(" / "):"—"}</td><td>{[x.wins,x.losses,x.unfinished].join(" / ")}</td></tr>})}</tbody></table></div></article>}
 </div><div hidden={view!=="团队竞技"} className="module-page337"><article><h2>团队竞技样本</h2><p>随机固定阵容，双方交换阵营；未控制英雄位置、阵容配合等因素，团队胜率不可作为单英雄因果证据。</p>{chosen.teams.length?<div className="match-report-scroll"><table className="balance-table"><thead><tr><th>赛制</th><th>阶段</th><th>原版完成</th><th>候选完成</th><th>平均结束轮</th></tr></thead><tbody>{chosen.teams.map(t=>{const b=base?.teams.find(x=>x.format===t.format&&x.tier===t.tier);return <tr key={t.format+":"+t.tier}><th>{t.format}V{t.format}</th><td>{tierName(t.tier)}</td><td>{b?b.settled+"/"+b.total:"—"}</td><td>{t.settled}/{t.total}</td><td>{b?b.meanRound.toFixed(1)+" → ":""}{t.meanRound.toFixed(1)}</td></tr>})}</tbody></table></div>:<p>本方案仅完成单挑筛选，暂无团战复验。</p>}</article>
 </div><div hidden={view!=="专项复验"} className="module-page337"><article><h2>召唤物行动收益复审 · Lv.2</h2><p>闻骨与骸骨狼的实际敌方生命伤害分别统计；狼伤害比例只描述本次单挑样本，不代表召唤物独立英雄胜率。</p><div className="match-report-scroll"><table className="balance-table"><thead><tr><th>方案</th><th>本体伤害</th><th>狼伤害</th><th>狼伤害占比</th><th>狼阵亡</th></tr></thead><tbody>{data.profiles.map(p=><tr key={p.id}><th>{p.label}</th><td>{p.wolf.ownerDamage}</td><td>{p.wolf.damage}</td><td>{Math.round(100*p.wolf.damage/Math.max(1,p.wolf.damage+p.wolf.ownerDamage))}%</td><td>{p.wolf.deaths}</td></tr>)}</tbody></table></div></article>
 <article><h2>远程策略敏感性复验 · Lv.2</h2><p>留出种子下，比较原版AI与远程射击后拉开距离的诊断AI。这一策略不进入正式游戏。</p><div className="match-report-scroll"><table className="balance-table"><thead><tr><th>数值方案 / 策略</th><th>闻骨</th><th>血怒</th><th>听风</th><th>机枢</th><th>完成</th></tr></thead><tbody>{data.holdout.map(h=><tr key={h.profile+":"+h.policy}><th>{h.profile==="baseline"?"原版":"重点候选"} / {h.policy==="kite"?"远程拉扯":"标准"}</th>{[1,5,2,12].map(id=><td key={id}>{h.rates.find(r=>r.id===id)?.wins??"—"}/22</td>)}<td>{h.settled}/{h.total}</td></tr>)}</tbody></table></div></article>
 </div><div hidden={view!=="团队竞技"} className="module-page337">{chosen.teams.length>0&&<article><h2>{roster[hero].name} · 团战贡献</h2><small>每场平均实际伤害、有效治疗、得分回合贡献。仅限该英雄出场的固定样本，并非因果排名。</small><div className="match-report-scroll"><table className="balance-table"><thead><tr><th>赛制与阶段</th><th>出场</th><th>伤害</th><th>治疗</th><th>得分回合</th></tr></thead><tbody>{chosen.teams.filter(t=>t.tier===tier).map(t=>{const h=t.heroes.find(x=>x.id===hero);return <tr key={t.format}><th>{t.format}V{t.format} · {tierName(t.tier)}</th><td>{h?.games??0}</td><td>{h?.damage.toFixed(1)??"—"}</td><td>{h?.healing.toFixed(1)??"—"}</td><td>{h?.scoring.toFixed(1)??"—"}</td></tr>})}</tbody></table></div></article>}
 </div><div hidden={view!=="方案说明"} className="module-page337"><article><h2>验收边界</h2><p>{data.note}</p><p>暂不开放候选数值对战。正式数值须经确认，再进行独立版本迁移和存档兼容测试。</p></article></div></Workspace></>}
 </main>
}
