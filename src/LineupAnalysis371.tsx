import React from "react";
import {roster} from "./hex";
import {heroImage} from "./BattleEffects";
import {gearEffectLabel} from "./equipment";
import {analyzeLineup371,matchup371,scoutingInput,type MatchPreparation} from "./lineupAnalysis371";
import type {TacticDraft,TacticalHero} from "./tactics366";
import "./lineup371.css";
const name=(id:number)=>roster[id]?.name??"英雄 "+id;
type Result=ReturnType<typeof analyzeLineup371>;
function Crew({data,title}:{data:Result;title:string}){
 return <section className="lineup371-crew"><h3>{title}</h3>{!data.selected.length&&<p>尚未选择英雄。</p>}
 {data.selected.map(h=><details key={h.id} className="lineup371-hero"><summary><img src={heroImage(h.id)} alt=""/><span><b>{name(h.id)}</b><small>{h.isStarter?"首发":"替补"} · Lv.{h.build.level} · {h.equipped}件装备</small></span><span className="lineup371-mini">AP {h.stats.ap} / SPD {h.stats.spd}</span></summary>
 <div className="lineup371-detail"><p>HP {h.stats.hp} · MOV {h.stats.mov} · ATK {h.stats.atk} · MATK {h.stats.matk} · 普攻射程 {h.stats.rng}</p><p>已解锁路线节点：{h.talents.length?h.talents.map(n=>n.name).join("、"):"暂无"}</p>
 {h.talents.map(n=><p key={n.level}><b>{n.name}</b> · {n.desc}</p>)}<p>装备：{Object.values(h.build.equipment?.items??{}).map(g=>g?.name+" +"+g?.level).join("、")||"未装备"}</p>
 <p>装备特效：{h.gear.effects.map(gearEffectLabel).join("、")||"无"}</p>{h.gear.issues.map(i=><p key={i} className="tactics366-warning">{i}</p>)}
 {h.unspent>0&&<p>尚有 {h.unspent} 个可分配成长点。</p>}</div></details>)}
 </section>;
}
export default function LineupAnalysis371({draft,own,preparation,side=0,compact=false}:{draft:TacticDraft;own:TacticalHero[];preparation?:MatchPreparation|null;side?:0|1;compact?:boolean}){
 const input=scoutingInput(draft,own,preparation,side),a=analyzeLineup371(input.ownDraft,input.own),b=input.opponent?analyzeLineup371(input.opponent.draft,input.opponent.heroes):null;
 const m=b?matchup371(a,b):null;
 return <article className="lineup371" aria-label="赛前阵容分析"><header><h2>{compact?"技能联动与阵容检查":"赛前阵容分析"}</h2><p>{draft.format}V{draft.format} · {input.locked?"本场已锁定培养快照":"本队当前方案"} · {b?"双方公开阵容":"对手未公开"}</p></header>
 {!compact&&<p className="lineup371-context">{b?"双方锁定后才可查看本场实际培养与装备；不显示对方秘密部署。":"暗选保护中：不会读取对方首发、替补、成长或装备。锁定双方阵容后才开放实际对比。"}</p>}
 {b&&m?.available&&<section className="lineup371-comparison"><h3>首发基础数值对比</h3><div className="lineup371-compare-head"><b>我方</b><span>指标</span><b>对方</b></div>{([["HP总计","hp"],["AP合计","ap"],["MOV合计","mov"]] as const).map(([label,k])=><div className="lineup371-compare" key={k}><strong>{a.total[k]}</strong><span>{label}</span><strong>{b.total[k]}</strong></div>)}<h3>基础速度顺序</h3><div className="lineup371-speed">{m.order.map(h=><span key={h.side+":"+h.id} data-side={h.side}>{name(h.id)} <b>{h.spd}</b></span>)}</div><small>仅按基础SPD降序展示，同速不代表确定先手；战斗状态可改变行动顺序。</small></section>}
 {b&&!m?.available&&<p>有培养快照缺失或阵容不完整，无法可靠比较。</p>}
 <div className={"lineup371-crews"+(b?" two":"")}><Crew data={a} title={b?"我方阵容":"本队阵容"}/>{b&&<Crew data={b} title="对方公开阵容"/>}</div>
 <section><h3>技能联动</h3>{a.combos.length?a.combos.map(c=><div key={c.title} className="lineup371-note"><b>{c.title}</b><p>{c.detail}</p></div>):<p>{draft.format===1?"单挑不评价多英雄联动。":"当前首发未命中已验证的技能联动组合。"}</p>}</section>
 <section><h3>赛制与配装检查</h3>{a.tips.map(t=><p key={t}>{t}</p>)}{a.conflicts.map(c=><p key={c.name} className="tactics366-warning">唯一装备冲突：{c.name} · {c.heroes.map(name).join("、")}</p>)}</section>
 {m?.available&&<section><h3>对阵注意事项</h3>{m.tips.length?m.tips.map(t=><div key={t} className="lineup371-note">{t}</div>):<p>未命中当前已录入的对阵提示；仍需根据实际地形、技能及状态判断。</p>}</section>}
 <small>分析仅使用当前引擎静态属性和已解锁节点；不预测胜率，不自动换装、选人、部署或操作战斗。</small></article>;
}
