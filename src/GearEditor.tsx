import {EquipmentIcon} from "./EquipmentIcon346";
import React,{useState} from "react";
import {slots,templates,template,gearSummary,blankLoadout,pendingEffects,type Loadout,type Gear} from "./equipment";
import {unitStats,roster} from "./hex";
import {type HeroBuild} from "./growth";
import {ClubIcon,slotArt} from "./ClubVisual";
import {heroImage} from "./BattleEffects";
export default function GearEditor({id,build,close,save}:{id:number;build:HeroBuild;close:()=>void;save:(b:HeroBuild)=>void}){
 const [load,setLoad]=useState<Loadout>(()=>structuredClone(build.equipment??blankLoadout()));
 const stats=gearSummary(id,load),base=unitStats({id,build:{...build,equipment:undefined}}),equipped=unitStats({id,build:{...build,equipment:load}});
 const update=(slot:typeof slots[number],g?:Gear)=>setLoad(old=>{const items={...old.items};if(g)items[slot]=g;else delete items[slot];return {...old,items}});
 return <div className="growth-backdrop" onClick={close}><section className="growth-modal gear-modal" role="dialog" aria-modal="true" aria-label="英雄装备" onClick={e=>e.stopPropagation()}>
 <header><img src={heroImage(id)} alt=""/><div><h2>{roster[id].name} · 装备配置</h2><small>练习专用装备库 · 不消耗真实金币</small></div><button aria-label="关闭装备" onClick={close}>×</button></header>
 <div className="gear-summary"><div><small>装备评分</small><strong className={stats.issues.length?"gear-invalid":""}>{stats.score} / 100</strong></div><div><small>模拟累计成本</small><strong>{stats.cost} G</strong></div><div><small>模拟回售价</small><strong>{Math.round(stats.sell*100)/100} G</strong></div></div>
 <div className="gear-meter"><i style={{width:Math.min(stats.score,100)+"%",background:stats.issues.length?"#d96363":"#63bf9a"}}/></div>
 <div className="gear-stats">{(["hp","atk","matk","def","mdef","spd","vis","mov"] as const).map((k,i)=><div key={k}><small>{["生命","物攻","法攻","物防","法防","速度","视野","移动"][i]}</small><b>{equipped[k]} <small style={{color:equipped[k]>=base[k]?"#78cdad":"#ed9494"}}>{equipped[k]>base[k]?"+":""}{equipped[k]-base[k]||""}</small></b></div>)}</div>
 <div className="gear-slots">{slots.map(slot=>{const g=load.items[slot],r=g&&template(g.name);return <section key={slot}><label className="club-gear-label"><EquipmentIcon name={g?.name} slot={slot}/>{slot}</label><select aria-label={slot+"装备"} value={g?.name??""} onChange={e=>update(slot,e.target.value?{name:e.target.value,unlocked:0,level:0}:undefined)}><option value="">未穿戴</option>{templates.filter(r=>r[0]===slot).map(r=><option key={r[1]} value={r[1]}>{r[1]} · {r[2]} · {r[5]}分</option>)}</select>{r&&g&&<><p>{r[3]} · {r[7]==="散"?"散件":r[7]+"套"}</p><div className="gear-upgrades"><label>解锁强化<select aria-label={slot+"解锁强化"} value={g.unlocked} onChange={e=>{const unlocked=Number(e.target.value);update(slot,{name:g.name,unlocked,level:Math.min(g.level,unlocked),...(unlocked===3&&g.mod?{mod:g.mod}:{})})}}>{[0,1,2,3].map(x=><option key={x} value={x}>+{x}</option>)}</select></label><label>启用等级<select aria-label={slot+"启用等级"} value={g.level} onChange={e=>update(slot,{...g,level:Number(e.target.value)})}>{Array.from({length:g.unlocked+1},(_,x)=><option key={x} value={x}>+{x}</option>)}</select></label></div><small>+1 {r[8]} / +2 {r[9]} / +3 {r[10]}</small>{g.unlocked===3&&<label>改造<select aria-label={slot+"改造"} value={g.mod??""} onChange={e=>{const {mod,...rest}=g;update(slot,e.target.value?{...rest,mod:e.target.value as Gear["mod"]}:rest)}}><option value="">原始增量</option><option value="def">三级替换物防+1</option><option value="mdef">三级替换法防+1</option></select></label>}</>}</section>})}</div>
 <div className="gear-sets">{["铁壁","猎手","秘法","游侠"].map(n=><span key={n} className={(stats.sets[n]??0)>=2?"gear-active":""}>{n} {stats.sets[n]??0}/4 {(stats.sets[n]??0)>=4?" · 双档激活":(stats.sets[n]??0)>=2?" · 两件激活":""}</span>)}</div>
 <p>穿透：物 {stats.bonus.phys} / 法 {stats.bonus.magic} / 百分比 {stats.bonus.percent}% · 暴击率 {stats.bonus.crit}% · 韧性 {stats.bonus.tenacity}%（待接入抗性规则）</p>
 {!!stats.effects.length&&<p>特殊效果：{stats.effects.map(x=>pendingEffects.includes(x)?x+"（待接入）":x).join(" · ")}</p>}
 <label className="gear-medkit"><input type="checkbox" checked={!!load.medkit} onChange={e=>setLoad({...load,medkit:e.target.checked})}/> 应急药包（20G · 2AP恢复8HP · 不计分）</label>
 {!!stats.issues.length&&<p className="gear-invalid" role="alert">{stats.issues.join("；")}</p>}
 <footer><small>装备数值为总纲候选测试值；上场后锁定。电脑暂不穿戴。</small><button onClick={()=>setLoad(blankLoadout())}>清空</button><button disabled={!!stats.issues.length} onClick={()=>{save({...build,equipment:load});close()}}>保存配装</button></footer>
 </section></div>
}
