import type {XPAward} from "./experience352";
import React from "react";
import {TacticalBreakdown} from "./Review367";
import type {MatchReport as Data} from "./matchStats";
import {roster} from "./hex";
import {heroImage} from "./BattleEffects";
export default function MatchReport({report,xpAwards,facilityRewards,onReplay}:{report?:Data;xpAwards?:XPAward[];facilityRewards?:{hall:[number,number];honors:[number,number]};onReplay?:(revision:number)=>void}){
 const rewards=xpAwards!==undefined?<div className="xp-match352"><h3>正式比赛经验</h3>{xpAwards.length?xpAwards.map(a=><span key={a.hero}>{roster[a.hero]?.name} +{a.amount} XP</span>):<p>本场不发放英雄经验。</p>}</div>:null;
 const benefits=facilityRewards?<div className="xp-match352"><h3>建筑经营补贴</h3>{(["蓝方","红方"] as const).map((name,i)=><span key={name}>{name} · 总部 +{facilityRewards.hall[i]} G · 荣誉 +{facilityRewards.honors[i]} G</span>)}</div>:null;
 if(!report)return <>{rewards}{benefits}<p>该场比赛为旧版本，暂无完整统计。</p></>;
 const leaders=([{key:"damage",label:"输出"},{key:"healing",label:"治疗"},{key:"scoringRounds",label:"祭坛贡献"}] as const).map(({key,label})=>{const eligible=report.heroes.filter(h=>h.id!==8),max=Math.max(0,...eligible.map(h=>h[key]));return {label,max,names:eligible.filter(h=>max>0&&h[key]===max).map(h=>roster[h.id]?.name).join("、")};});
 return <section className="match-report"><h2>赛后技术统计</h2>{rewards}{benefits}<p>第 {report.round} 轮结束 · {report.actions} 次操作 {report.fromRevision>0&&<strong> · 旧存档：仅统计续局后的操作</strong>}</p>
 <div className="report-leaders">{leaders.map(l=><div key={l.label}><small>{l.label}领先</small><strong>{l.names||"—"}</strong><span>{l.max}</span></div>)}</div><small>伤害仅计敌方实际生命损失；承伤包含陷阱等生命损失。治疗为有效回血，不含复活。骸骨狼单独统计；祭坛为回合末占领与得分贡献，不重复增加比赛积分。</small>
 {[1,2].map(side=><div key={side}><h3>{side===1?"蓝方":"红方"}</h3><div className="match-report-scroll"><table><thead><tr><th>英雄</th><th>伤害</th><th>承伤</th><th>治疗</th><th>受疗</th><th>击杀</th><th>阵亡</th><th>占坛轮数</th><th>得分轮数</th></tr></thead><tbody>{report.heroes.filter(h=>h.side===side).map(h=><tr key={h.id}><th><img src={heroImage(h.id)} alt=""/>{roster[h.id]?.name}</th><td>{h.damage}</td><td>{h.taken}</td><td>{h.healing}</td><td>{h.received}</td><td>{h.kills}</td><td>{h.deaths}</td><td>{h.altarRounds}</td><td>{h.scoringRounds}</td></tr>)}</tbody></table></div></div>)}
 <TacticalBreakdown data={report.tactical} onReplay={onReplay}/>
 </section>;
}
