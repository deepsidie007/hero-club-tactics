import React,{useMemo,useState,useEffect} from "react";
import BattleMap from "./BattleMap";
import {heroImage,describeEvent} from "./BattleEffects";
import {roster,unitStats} from "./hex";
import {mapDef,onBoard,type MapId} from "./mapFeatures";
import {availableActions,createLab,labAct,labView,opponentIds,profiles,type Scenario,type LabSession} from "./lab363/session";
import "./mechanism363.css";

export default function MechanismSandbox363({close}:{close:()=>void}){
 const [s,S]=useState<LabSession>(()=>createLab("bone",true)),[focus,F]=useState(-1),[showSkill,Q]=useState(false),[err,E]=useState(""),[panel,P]=useState(true),[resetNonce,N]=useState(0);
 const [opponent,O]=useState(0),[map,M]=useState<MapId>("duel"),[seed,Z]=useState(363001);
 const v=useMemo(()=>labView(s),[s]),actor=v.units.find(u=>u.id===v.actor),p=profiles[s.scenario],board=mapDef(v.mapId);
 const actions=useMemo(()=>availableActions(s,focus),[s,focus]);
 const cellOptions=board.tiles.flatMap((t,k)=>onBoard(v.mapId,k)&&t.ap?[k]:[]);
 function reset(scenario=s.scenario,candidate=s.candidate,enemy=opponent,arena=map,newSeed=seed){
  try{S(createLab(scenario,candidate,enemy,arena,newSeed));F(-1);E("");Q(false);P(true);N(x=>x+1);O(enemy);M(arena);Z(newSeed);}catch(e){E(String((e as Error).message))}
 }
 function act(action:string,target:number,path?:number[]){
  try{S(labAct(s,action,target,path));F(-1);E("");Q(false)}catch(e){E(String((e as Error).message))}
 }
 useEffect(()=>{const onKey=(e:KeyboardEvent)=>{if(e.key==="Escape"){e.preventDefault();close()}};window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey)},[close]);
 const actionFor=(name:string)=>actions.find(a=>a.action===name);
 const activate=(name:string)=>{const a=actionFor(name);if(a)act(a.action,a.target,a.path)};
 const win=v.winner===1?"蓝方":v.winner===2?"红方":"";
 return <section className="lab363" role="dialog" aria-modal="true" aria-label="机制验证沙盘">
  <header className="lab363-header"><div><small>V3.0.63 · 本地隔离测试</small><h1>机制验证沙盘</h1></div><span className="lab363-tag">{s.candidate?"候选规则":"现行规则"}</span><button onClick={close}>关闭沙盘</button></header>
  <div className="lab363-config">
   <label>测试英雄<select aria-label="沙盘测试英雄" value={s.scenario} onChange={e=>reset(e.target.value as Scenario)}>{Object.entries(profiles).map(([k,x])=><option key={k} value={k}>{x.title}</option>)}</select></label>
   <label>规则<select aria-label="沙盘规则" value={s.candidate?"candidate":"reference"} onChange={e=>reset(s.scenario,e.target.value==="candidate")}><option value="reference">现行规则</option><option value="candidate">候选规则</option></select></label>
   <label>对手<select aria-label="沙盘对手" value={opponent} onChange={e=>reset(s.scenario,s.candidate,Number(e.target.value))}>{opponentIds.map(id=><option key={id} value={id}>{roster[id].name}</option>)}</select></label>
   <label>地图<select aria-label="沙盘地图" value={map} onChange={e=>reset(s.scenario,s.candidate,opponent,e.target.value as MapId)}><option value="duel">试炼平原</option><option value="duelGrove">试炼密林</option></select></label>
   <label>种子<select aria-label="沙盘种子" value={seed} onChange={e=>reset(s.scenario,s.candidate,opponent,map,Number(e.target.value))}>{[363001,363002,363003].map(n=><option key={n}>{n}</option>)}</select></label>
   <button onClick={()=>reset()}>重开同一局</button><button onClick={()=>P(x=>!x)}>{panel?"收起操作栏":"打开操作栏"}</button>
  </div>
  <div className="lab363-notice"><b>{s.candidate?p.rule:"使用当前正式机制作为对照。"}</b><span>切换设置会重开本局。两人同屏轮流行动，不联网、不记经验或金币、不保存。候选伤害不显示旧版预估，以实际结算为准。</span></div>
  <div className="lab363-body">
   <div className="lab363-field immersive-battle"><BattleMap key={resetNonce} s={v} focus={focus} pick={k=>{F(k);P(true)}} busy={false} showSkill={showSkill} setShowSkill={Q} rangeLevel={showSkill?0:-1} /></div>
   {panel&&<aside className="lab363-panel">
    <div className="lab363-turn"><span>第 {v.round} 轮 · 行动 {v.version}</span><strong>{win?win+"胜利":(v.side===1?"蓝方":"红方")+"行动"}</strong></div>
    {actor&&<div className="lab363-actor"><img alt="" src={heroImage(actor.id)}/><div><h2>{roster[actor.id].name}</h2><strong>{actor.ap} AP · {actor.moves} MOV</strong><span>HP {actor.hp}/{unitStats(actor).hp} · {actor.hit?"主动攻击不可用":"主动攻击可用"}</span>{actor.id===8&&s.candidate&&s.scenario==="bone"&&<span>上一轮魂火授权：{s.battle.units[1].gearUsed.studySoulCommand===v.round-1?"有":"无"}</span>}{actor.id===2&&s.candidate&&s.scenario==="wind"&&<span>脱战机会：{actor.gearUsed.studyRetreatRound===v.round?"可用":"未获得"}</span>}</div></div>}
    <div className="lab363-roster">{v.units.map(u=><div key={u.id}><span style={{color:u.side===1?"#89d1f4":"#ff9e90"}}>{roster[u.id].name}</span><span>{u.hp} HP</span></div>)}</div>
    <label>行动目标<select value={focus} aria-label="沙盘行动目标" onChange={e=>F(Number(e.target.value))}><option value={-1}>点击战场或选择格子</option>{cellOptions.map(k=>{const u=v.units.find(x=>x.pos===k&&!x.under),t=board.tiles[k];return <option key={k} value={k}>{u?roster[u.id].name+" · ":""}({t.q},{t.r}) {t.terrain}</option>})}</select></label>
    <div className="lab363-actions">
     <button disabled={!!win||!actionFor("move")} onClick={()=>activate("move")}>{actionFor("move")?.label??"移动"}</button>
     <button disabled={!!win||!actionFor("attack")} onClick={()=>activate("attack")}>普通攻击</button>
     <button disabled={!!win||!actionFor("skill")} onClick={()=>activate("skill")}>核心技能</button>
     <button disabled={!!win||!actionFor("interact")} onClick={()=>activate("interact")}>地图互动</button>
     <button className="lab363-end" disabled={!!win} onClick={()=>act("end",0)}>结束行动</button>
    </div>
    {err&&<p role="alert">{err}</p>}
    <h3>实际结算记录</h3><div className="lab363-log" aria-live="polite">{v.events.length?v.events.slice(-8).reverse().map(e=><div key={e.revision+":"+e.sequence}><small>行动 {e.revision}</small><span>{describeEvent(e)}</span></div>):<p>等待首个行动。</p>}</div>
   </aside>}
  </div>
 </section>;
}
