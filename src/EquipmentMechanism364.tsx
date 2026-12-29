import React,{useEffect,useState} from "react";
import BattleMap from "./BattleMap";
import {movementRoutes} from "./movement";
import {mapDef} from "./mapFeatures";
import {newGearBattle,gearAct,gearView,controlStimulus,tenacityPercent,labIceCells,restoreEnergy,rescueBonus,type GearScenario} from "./lab363/gear364";
import "./mechanism363.css";
import "./equipment364.css";
type Tab=GearScenario|"energy"|"rescue";
const titles:Record<Tab,string>={ice:"踏雪之靴 · 冰滑",tenacity:"坚毅面甲 / 清心戒 · 韧性",energy:"聚能之戒",rescue:"急救徽章"};
export default function EquipmentMechanism364({close}:{close:()=>void}){
 const [tab,T]=useState<Tab>("ice"),[gear,G]=useState(1),[s,S]=useState(()=>newGearBattle("ice",true)),[focus,F]=useState(62),[err,E]=useState(""),[nonce,N]=useState(0),[energy,A]=useState({amount:1,used:false}),[rescue,R]=useState({hp:20,used:false});
 const v=gearView(s),u=s.units[2],actor=s.units[v.actor],routes=movementRoutes(v),route=routes.get(focus),cell=mapDef("duel").tiles[u.pos];
 function reset(t:Tab=tab,g=gear){T(t);G(g);E("");F(62);N(n=>n+1);if(t==="ice"||t==="tenacity")S(newGearBattle(t,g));A({amount:1,used:false});R({hp:20,used:false})}
 function act(action:string,k=0,path?:number[]){try{S(gearAct(s,action,k,path));E("");F(-1)}catch(e){E((e as Error).message)}}
 useEffect(()=>{const f=(e:KeyboardEvent)=>{if(e.key==="Escape")close()};window.addEventListener("keydown",f);return()=>window.removeEventListener("keydown",f)},[close]);
 return <section className="lab363 gear364" role="dialog" aria-modal="true" aria-label="装备机制专项">
 <header className="lab363-header"><div><small>V3.0.64 · 隔离候选规则</small><h1>装备机制验证</h1></div><button onClick={close}>关闭沙盘</button></header>
 <div className="lab363-config">{(Object.keys(titles) as Tab[]).map(t=><button key={t} aria-pressed={tab===t} onClick={()=>reset(t,t==="tenacity"?20:1)}>{titles[t]}</button>)}<button onClick={()=>reset()}>重置实验</button></div>
 <div className="lab363-notice"><b>{titles[tab]}</b><span>{tab==="ice"?"紫色标记为测试冰面；主动进入后沿原方向滑一格，不额外消耗 AP 或 MOV，每轮装备免疫一次合法滑动。":tab==="tenacity"?"按新增硬控回合积累确定性抵抗进度，每100点抵消一轮。下方按钮为受控刺激，不是正式技能。":"独立基础契约演示，不属于实际英雄资源或复活机制。"} 不写入世界、仓库或赛事。</span></div>
 {tab==="ice"||tab==="tenacity"?<div className="lab363-body">
 <div className="lab363-field immersive-battle"><BattleMap key={nonce} s={v} focus={focus} pick={F} busy={false} showSkill={false} setShowSkill={()=>{}} previewCells={tab==="ice"?[...labIceCells]:[]}/></div>
 <aside className="lab363-panel">
 <label>装备对照<select aria-label="装备对照" value={gear} onChange={e=>reset(tab,Number(e.target.value))}><option value={0}>不穿戴</option>{tab==="ice"?<option value={1}>踏雪之靴</option>:<><option value={10}>坚毅面甲 · 10%</option><option value={20}>坚毅面甲 + 清心戒 · 20%</option></>}</select></label>
 <div className="lab363-turn"><span>第 {v.round} 轮</span><strong>{actor?.id===2?"听风":"铁城"} 行动</strong></div>
 <div className="gear364-stats"><div>听风 HP <b>{u.hp}</b></div><div>AP / MOV <b>{u.ap} / {u.moves}</b></div><div>位置 <b>{cell?cell.q+","+cell.r:"离场"}</b></div></div>
 {tab==="ice"?<>
 <div className="gear364-stats"><div>本轮免疫 <b>{u.gearUsed.studyIceRound===v.round?"已消耗":gear?"可用":"无"}</b></div><div>累计滑动 <b>{u.gearUsed.studySlides??0}</b></div></div>
 <button disabled={!routes.has(62)||!!v.winner} onClick={()=>act("move",62,routes.get(62)?.path)}>测试移动至冰面 (0,-1)</button>
 <label>移动目标<select aria-label="冰滑目标" value={focus} onChange={e=>F(Number(e.target.value))}><option value={-1}>选择或点击格子</option>{[...routes.keys()].map(k=>{const c=mapDef("duel").tiles[k];return <option key={k} value={k}>({c.q},{c.r}) {labIceCells.includes(k)?"冰面":c.terrain}</option>})}</select></label>
 <button disabled={!route||!!v.winner} onClick={()=>act("move",focus,route?.path)}>执行移动 {route?route.ap+" AP":""}</button>
 </>:<>
 <div className="gear364-stats"><div>韧性 <b>{tenacityPercent(s)}%</b></div><div>抵抗进度 <b>{u.gearUsed.studyTenacityCredit??0}/100</b></div><div>抵消轮数 <b>{u.gearUsed.studyTenacityBlocked??0}</b></div><div>禁锢 / 眩晕 <b>{u.root} / {u.stun}</b></div></div>
 <button disabled={!!v.winner} onClick={()=>S(controlStimulus(s,"root",2))}>注入 2 轮禁锢</button><button disabled={!!v.winner} onClick={()=>S(controlStimulus(s,"stun",1))}>注入 1 轮眩晕</button><p>重复覆盖不累积；结束行动推进状态。刺激不消耗英雄技能或 AP。</p></>}
 <button disabled={!!v.winner} onClick={()=>act("end")}>结束行动</button>{err&&<p role="alert">{err}</p>}
 </aside></div>:<div className="gear364-fixtures">
 {tab==="energy"?<article><h2>独立资源 · 候选专注</h2><strong className="gear364-value">{energy.amount} / 3</strong><p>触发状态：{energy.used?"已使用":"可用"}</p><button onClick={()=>A(x=>restoreEnergy(x,true,"focus"))}>模拟有效资源触发</button><button onClick={()=>A(x=>restoreEnergy(x,true,"AP"))}>模拟 AP（无效果）</button><button onClick={()=>A(x=>restoreEnergy(x,false,"focus"))}>模拟不合格事件</button><button onClick={()=>A(x=>({...x,amount:3}))}>填满资源</button><p>每场首次符合条件、非满值的独立资源恢复 1 点。真实资源和触发条件仍待确认。</p></article>:<article><h2>救援后额外治疗 · 假设目标</h2><strong className="gear364-value">{rescue.hp} / 75 HP</strong><p>触发状态：{rescue.used?"已使用":"可用"}</p><button onClick={()=>R(x=>rescueBonus(x,true))}>模拟基础救援成功</button><button onClick={()=>R(x=>rescueBonus(x,false))}>模拟普通复活 / 失败</button><button onClick={()=>R(x=>({...x,hp:75}))}>填满生命</button><p>只验证成功救援后的10%最大生命（取整）额外治疗。未创建真实倒地、救援或复活机制。</p></article>}
 </div>}
 </section>
}
