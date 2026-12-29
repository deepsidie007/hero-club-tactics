import React,{useEffect,useState} from "react";
import {Workspace,WorkspaceTabs} from "./ModuleWorkspace";
import {heroImage} from "./BattleEffects";
import {roster} from "./hex";
import BalanceLab from "./BalanceLab";
import BalanceFix358 from "./BalanceFix358";
import BalanceFinal361 from "./BalanceFinal361";
import EquipmentReview365 from "./EquipmentReview365";
import MechanismReview362 from "./MechanismReview362";
import "./balance357.css";
type Rate={id:number;games:number;wins:number;losses:number;unfinished:number};
type Summary={total:number;settled:number;blue:number;red:number;meanActions:number;meanRounds:number};
type Duel=Summary&{id:string;label:string;rates:Rate[];matrix:{id:number;other:number;wins:number;losses:number;unfinished:number;map:string}[]};
type GearRow={games:number;beforeWins:number;afterWins:number;improved:number;worsened:number;unfinished:number;meanCost:number;minScore:number;maxScore:number};
type TeamResult={id:string;a:number;b:number;unfinished:number;meanRounds:number;meanActions:number;scores:number[][]};
type Change={id:number;fields:[string,number,number][]};
type Report={version:string;date:string;current:Summary;all:Summary;duels:Duel[];gear:(GearRow&{level:number;heroes:(GearRow&{id:number})[]})[];teams:{format:number;scenario:number;label:string;map:string;a:number[];b:number[];cost:number;stages:TeamResult[]}[];teamStats:(Summary&{format:number;stage:string})[];contributions:{format:number;stage:string;heroes:{id:number;games:number;wins:number;unfinished:number;damage:number;healing:number;scoring:number;deaths:number}[]}[];diagnostics:(Summary&{id:string;rates:Rate[]})[];wolf:{stage:string;games:number;ownerDamage:number;wolfDamage:number}[];heroes:{id:number;name:string;ap:number;hp:number;atk:number;matk:number;def:number;mdef:number;mov:number;spd:number;rng:number}[];gearAudit:{count:number;quality:Record<string,number>;audit:{level:number;valid:number;invalid:number;reasons:Record<string,number>;items:Record<string,number>}[];pendingEffects:string[]};changes:Change[];changesB:Change[];methodology:Record<string,string>};
const name=(id:number)=>roster[id]?.name??String(id);
const pct=(wins:number,total:number)=>total?Math.round(wins/total*1000)/10:0;
const score=(r:Rate)=>pct(r.wins,r.games);
const stageLabel:Record<string,string>={rookie:"Lv.1 无装备",core:"Lv.2 无装备",route0:"Lv.8 路线一",route1:"Lv.8 路线二",mixed:"Lv.8 混合路线",unique:"Lv.8 唯一装备",candidate:"候选 A",candidateB:"候选 B",holdout:"留出标准",kite:"留出远程走位","candidateB-original":"候选 B 原种子"};
const roles:Record<number,string>={0:"前排控制",1:"双单位召唤",2:"远程游击",3:"位移控制",4:"近战突袭",5:"持续输出",6:"前排治疗",7:"控制治疗",9:"魔法防护",10:"突进刺客",11:"范围法术",12:"阵地工程"};
const pages=["机制专项","装备复验","最终平衡","修正复验","英雄对阵","装备与成长","阵容克制","候选方案","测试说明"];
export default function BalanceReview357({exit}:{exit:()=>void}){
 const [data,D]=useState<Report|null>(null),[error,E]=useState(""),[page,P]=useState(pages[0]),[tier,T]=useState("core"),[hero,H]=useState(1),[format,F]=useState(3),[teamStage,S]=useState("mixed"),[history,Legacy]=useState(false);
 useEffect(()=>{let stop=false;fetch("/balance357.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error("平衡报告读取失败");return r.json()}).then(x=>{if(!stop)D(x)}).catch(e=>{if(!stop)E(String(e.message))});return()=>{stop=true}},[]);
 if(history)return <BalanceLab exit={()=>Legacy(false)}/>;
 const d=data,duel=d?.duels.find(x=>x.id===tier),selected=duel?.rates.find(x=>x.id===hero),h=d?.heroes.find(x=>x.id===hero);
 const contribution=d?.contributions.find(x=>x.format===format&&x.stage===teamStage);
 const changes=(rows:Change[])=>rows.map(c=><div className="review-change357" key={c.id}><b>{name(c.id)}</b><span>{c.fields.map(([k,a,b])=>k+" "+a+" → "+b).join(" · ")}</span></div>);
 return <main className="economy-screen module-shell337 balance-lab review357">
 <header className="recruit-header"><div><small>V3.0.65 · 机制沙盘</small><h1>英雄平衡实验室</h1></div><div className="review-actions357"><button onClick={()=>Legacy(true)}>历史实验</button><button onClick={exit}>返回大厅</button></div></header>
 {error&&<p role="alert">{error}</p>}{!d&&!error&&<p>读取最新报告…</p>}
 {d&&<>
 {page!=="修正复验"&&page!=="最终平衡"&&page!=="机制专项"&&page!=="装备复验"&&<div className="review-stats357"><article><small>V3.0.57 历史模拟</small><strong>{d.all.total.toLocaleString()}</strong></article><article><small>当时规则主测</small><strong>{d.current.total}</strong></article><article><small>实际决胜</small><strong>{d.all.settled}</strong></article><article><small>正式数值</small><strong className="review-green357">未改动</strong></article></div>}
 <WorkspaceTabs items={pages} active={page} select={P} label="平衡报告导航"/>
 <Workspace view={page}>
 {page==="机制专项"&&<MechanismReview362/>}
 {page==="装备复验"&&<EquipmentReview365/>}
 {page==="最终平衡"&&<BalanceFinal361/>}
 {page==="修正复验"&&<BalanceFix358/>}
 {page==="英雄对阵"&&duel&&<>
 <article><div className="review-heading357"><div><h2>12 英雄全组合对阵</h2><p>每组对手交换蓝红方，单英雄每阶段 22 场。</p></div><label>成长阶段 <select aria-label="成长阶段" value={tier} onChange={e=>T(e.target.value)}>{d.duels.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></label></div>
 <div className="review-heroes357">{duel.rates.slice().sort((a,b)=>b.wins-a.wins||a.id-b.id).map(r=><button className={hero===r.id?"active":""} key={r.id} aria-pressed={hero===r.id} onClick={()=>H(r.id)}><img alt="" src={heroImage(r.id)}/><span><b>{name(r.id)}</b><small>{d.heroes.find(x=>x.id===r.id)?.ap} AP · {roles[r.id]}</small><span className="review-bar357"><i style={{width:score(r)+"%"}}/></span></span><strong>{score(r)}%</strong></button>)}</div></article>
 {selected&&h&&<article><div className="review-heading357"><div><h2>{h.name} · {roles[hero]}</h2><p>胜 {selected.wins} / 负 {selected.losses} / 未决 {selected.unfinished}</p></div><span>HP {h.hp} · AP {h.ap} · MOV {h.mov}</span></div><div className="match-report-scroll"><table className="balance-table"><thead><tr><th>对手</th><th>胜</th><th>负</th><th>未决</th><th>地图</th></tr></thead><tbody>{duel.matrix.filter(m=>m.id===hero).map(m=><tr key={m.other}><td>{name(m.other)}</td><td>{m.wins}</td><td>{m.losses}</td><td>{m.unfinished}</td><td>{m.map==="duel"?"平原":"林地"}</td></tr>)}</tbody></table></div></article>}
 <article><h2>成长轨迹</h2><div className="match-report-scroll"><table className="balance-table"><thead><tr><th>英雄</th><th>AP</th>{d.duels.map(x=><th key={x.id}>{x.label}</th>)}</tr></thead><tbody>{d.heroes.map(h=><tr key={h.id}><td>{h.name}</td><td>{h.ap}</td>{d.duels.map(x=><td key={x.id}>{x.rates.find(r=>r.id===h.id)?.wins??0}/22</td>)}</tr>)}</tbody></table></div></article>
 </>}
 {page==="装备与成长"&&<>
 <article><h2>同场配对验证 · 五件套</h2><p>同一路线、对手、地图、种子；只改变一方装备。装备名称不重复。</p><div className="match-report-scroll"><table className="balance-table"><thead><tr><th>强化档</th><th>总价</th><th>空装胜</th><th>配装胜</th><th>负转胜</th><th>胜转负</th></tr></thead><tbody>{d.gear.map(x=><tr key={x.level}><td>+{x.level}</td><td>{x.meanCost} G</td><td>{x.beforeWins}/{x.games}</td><td>{x.afterWins}/{x.games}</td><td>{x.improved}</td><td>{x.worsened}</td></tr>)}</tbody></table></div><small>同一装备档每位英雄仅 4 场，不能据此排序所有装备。</small></article>
 <article><h2>各英雄装备前后</h2><div className="match-report-scroll"><table className="balance-table"><thead><tr><th>英雄</th>{d.gear.map(g=><th key={g.level}>+{g.level} 空装 → 配装胜场</th>)}</tr></thead><tbody>{d.heroes.map(h=><tr key={h.id}><td>{h.name}</td>{d.gear.map(g=>{const r=g.heroes.find(x=>x.id===h.id)!;return <td key={g.level}>{r.beforeWins} → {r.afterWins} / {r.games}</td>})}</tr>)}</tbody></table></div></article>
 <article><h2>全部 {d.gearAudit.count} 件装备 · 单件合法性审计</h2><p>{Object.entries(d.gearAudit.quality).map(([q,n])=>q+" "+n).join(" · ")}</p><div className="match-report-scroll"><table className="balance-table"><thead><tr><th>强化档</th><th>合法配置</th><th>被规则拦截</th><th>异常来源</th></tr></thead><tbody>{d.gearAudit.audit.map(a=><tr key={a.level}><td>+{a.level}</td><td>{a.valid}</td><td>{a.invalid}</td><td>{Object.keys(a.items).join("、")||"—"}</td></tr>)}</tbody></table></div><p>晨星自带首击破防，强化后额外固定穿透超过上限，V3.0.57 当时会拦截该穿戴等级，V3.0.58 已修复。待实装特效：{d.gearAudit.pendingEffects.join("、")}。</p></article>
 </>}
 {page==="阵容克制"&&<>
 <article><div className="review-heading357"><div><h2>阵容对抗配对样本</h2><p>双方各交换一次阵营；每组结果为左方:右方胜场。</p></div><label>赛制 <select aria-label="赛制" value={format} onChange={e=>F(Number(e.target.value))}><option value={3}>3V3</option><option value={5}>5V5</option></select></label></div>
 {d.teams.filter(t=>t.format===format).map(t=><section className="review-team357" key={t.scenario}><h3>{t.label}</h3><div className="review-lineup357"><span>{t.a.map(name).join(" · ")}</span><b>VS</b><span>{t.b.map(name).join(" · ")}</span></div><div className="review-team-results357">{t.stages.filter(x=>["rookie","mixed","unique"].includes(x.id)).map(x=><div key={x.id}><small>{stageLabel[x.id]}</small><strong>{x.a} : {x.b}</strong><small>{x.unfinished} 未决 · 均 {x.meanRounds} 轮</small></div>)}</div><small>唯一装备场景每方 {t.cost}G · 无重复装备</small></section>)}</article>
 <article><div className="review-heading357"><h2>团战贡献（出场均值）</h2><label>阶段 <select aria-label="团战阶段" value={teamStage} onChange={e=>S(e.target.value)}>{["rookie","mixed","unique"].map(k=><option key={k} value={k}>{stageLabel[k]}</option>)}</select></label></div><div className="match-report-scroll"><table className="balance-table"><thead><tr><th>英雄</th><th>出场</th><th>伤害</th><th>治疗</th><th>得分轮</th></tr></thead><tbody>{contribution?.heroes.map(r=><tr key={r.id}><td>{name(r.id)}</td><td>{r.games}</td><td>{r.damage}</td><td>{r.healing}</td><td>{r.scoring}</td></tr>)}</tbody></table></div></article>
 </>}
 {page==="候选方案"&&<>
 <article className="review-warning357"><h2>只做诊断，不替换正式规则</h2><p>初始样本显示召唤强势、部分游击及工程英雄单挑较弱。候选 A、B 均未达到预期：留出样本中闻骨仍胜 22/22、20/22，听风均为 0/22；机枢从 2/22 提升至 4/22、6/22。建议优先复查召唤行动经济及游击技能机制，而非直接替换数值。候选数值不会影响现有英雄、装备或存档。</p></article>
 <article><h2>留出地图与种子 · Lv.2</h2><p>标准 AI、两套候选数值以及远程攻击后拉开距离策略。每位英雄每组22场；最后一列为B在原始样本的复验。</p><div className="match-report-scroll"><table className="balance-table"><thead><tr><th>英雄</th>{d.diagnostics.map(x=><th key={x.id}>{stageLabel[x.id]}</th>)}</tr></thead><tbody>{d.heroes.map(h=><tr key={h.id}><td>{h.name}</td>{d.diagnostics.map(x=><td key={x.id}>{x.rates.find(r=>r.id===h.id)?.wins}/22</td>)}</tr>)}</tbody></table></div></article>
 <article><h2>候选 A · 温和调整</h2>{changes(d.changes)}<h2>候选 B · 定向调整</h2>{changes(d.changesB)}</article>
 <article><h2>候选团战复验</h2><div className="match-report-scroll"><table className="balance-table"><thead><tr><th>阵容</th><th>现行 Lv.8</th><th>候选 A</th><th>候选 B</th></tr></thead><tbody>{d.teams.map(t=><tr key={t.format+"-"+t.scenario}><td>{t.format}V{t.format} · {t.label}</td>{["mixed","candidate","candidateB"].map(k=>{const x=t.stages.find(s=>s.id===k)!;return <td key={k}>{x.a}:{x.b} {x.unfinished?"（未决 "+x.unfinished+"）":""}</td>})}</tr>)}</tbody></table></div></article>
 <article><h2>召唤专项 · 闻骨与骸骨狼</h2><div className="match-report-scroll"><table className="balance-table"><thead><tr><th>阶段</th><th>本体伤害</th><th>狼伤害</th><th>狼贡献占比</th></tr></thead><tbody>{d.wolf.map(w=><tr key={w.stage}><td>{stageLabel[w.stage]}</td><td>{w.ownerDamage}</td><td>{w.wolfDamage}</td><td>{pct(w.wolfDamage,w.ownerDamage+w.wolfDamage)}%</td></tr>)}</tbody></table></div></article>
 </>}
 {page==="测试说明"&&<article><h2>测试方法与边界</h2>{Object.entries(d.methodology).map(([k,v])=><p key={k}>{v}</p>)}<p>数据生成日期：{d.date}。未把模拟胜率当作正式赛季胜率。</p><a href="/balance357.json" download="balance357.json">下载完整结构化平衡报告</a></article>}
 </Workspace>
 </>}
 </main>
}
