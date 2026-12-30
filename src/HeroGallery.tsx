import {artAccent378} from "./artPolish378";
import {HeroSkillAccent,ImpactBurst} from "./CombatVisual332";
import {ExperienceBar} from "./Experience352";
import {experienceProgress} from "./experience352";
import {Workspace} from "./ModuleWorkspace";
import React,{useEffect,useRef,useState} from "react";
import {roster} from "./hex";
import {heroImage} from "./BattleEffects";
import {Sprite,type Pose} from "./pixelArt325";
import {ModuleHeader,ClubIcon,slotArt,Crest} from "./ClubVisual";
import HeroTree from "./HeroTree";
import {treeHeroIds,treeState} from "./heroTree";
import {directionLabels,radarAxes,radarMax,galleryStats,skillNodes,skillGeometry,keyOf,hexArea,type Axial} from "./heroGallery";
import {slots,gearSummary} from "./equipment";
import {EquipmentIcon} from "./EquipmentIcon346";
import {blankPoints,type HeroBuild} from "./growth";
import {CareerContent} from "./CareerPanel";
const poses:[Pose,string][]=[["idle","待机"],["walk","移动"],["attack","攻击"],["cast","施法"],["hurt","受击"],["death","阵亡"]];
type Tab="属性"|"技能"|"装备"|"科技树"|"履历";
type Context={build?:HeroBuild;level?:number;owner?:number;ownerName?:string;data?:any;onTrain?:()=>void;onGear?:(slot?:typeof slots[number])=>void;onCareer?:()=>void;formal?:boolean};
function AnimationStage({id}:{id:number}){
 const [pose,P]=useState<Pose>("idle"),[dir,D]=useState(0),[replay,R]=useState(0),[wolf,W]=useState(false);
 const shown=wolf&&id===1?8:id;
 return <section className="gallery-stage-panel art-stage378" data-hero-stage378={shown} style={{"--hero-accent":artAccent378(shown)} as React.CSSProperties}>
 <div className="gallery-stage"><div className="gallery-platform"/><svg className="gallery-sprite" viewBox="0 0 200 200" aria-label={roster[shown].name+"动画预览"}><Sprite key={shown+":"+pose+":"+replay} id={shown} direction={dir} pose={pose} size={192} x={4} y={4}/>{pose==="cast"&&<g key={"cast:"+replay+":"+shown} transform="translate(100 111)"><HeroSkillAccent id={shown}/></g>}{pose==="attack"&&<g key={"attack:"+replay+":"+shown} transform="translate(100 100)"><ImpactBurst color={artAccent378(shown)}/></g>}</svg><span className="gallery-stage-label">{roster[shown].name} · {poses.find(p=>p[0]===pose)?.[1]}</span></div>
 {id===1&&<div className="gallery-control"><button aria-pressed={!wolf} onClick={()=>W(false)}>闻骨</button><button aria-pressed={wolf} onClick={()=>W(true)}>骸骨狼伙伴</button></div>}
 <div className="gallery-control" aria-label="动作">{poses.map(([p,n])=><button key={p} aria-pressed={pose===p} onClick={()=>{P(p);R(v=>v+1)}}>{n}</button>)}</div>
 <div className="gallery-direction"><label>朝向 <select aria-label="动画朝向" value={dir} onChange={e=>{D(Number(e.target.value));R(v=>v+1)}}>{directionLabels.map((n,i)=><option key={i} value={i}>{n}</option>)}</select></label><button onClick={()=>R(v=>v+1)}>重播动作</button></div>
 </section>
}
function Radar({id,build}:{id:number;build?:HeroBuild}){
 const stats=galleryStats(id,build),base=galleryStats(id);
 const scale=radarAxes.map(([k],i)=>Math.max(radarMax[i],stats[k]));
 const pt=(i:number,r:number)=>[150+Math.sin(i*2*Math.PI/radarAxes.length)*r,130-Math.cos(i*2*Math.PI/radarAxes.length)*r];
 const polygon=(ratio:number[])=>ratio.map((n,i)=>pt(i,n*88).join(",")).join(" ");
 return <><div className="gallery-radar-layout"><svg viewBox="0 0 300 260" aria-label="英雄属性雷达图" role="img">{[.25,.5,.75,1].map(v=><polygon key={v} points={polygon(radarAxes.map(()=>v))} fill="none" stroke="#5d735b"/>)}{radarAxes.map(([k,n],i)=>{const [x,y]=pt(i,88),[tx,ty]=pt(i,111);return <g key={k}><line x1="150" y1="130" x2={x} y2={y} stroke="#5d735b"/><text x={tx} y={ty} fill="#dbcda9" fontSize="12" dominantBaseline="middle" textAnchor="middle">{n}</text></g>})}<polygon points={polygon(radarAxes.map(([k],i)=>base[k]/scale[i]))} fill="#789e9340" stroke="#9dcab9" strokeDasharray="3 3"/><polygon points={polygon(radarAxes.map(([k],i)=>stats[k]/scale[i]))} fill="#c9a76247" stroke="#efcf83" strokeWidth="2"/></svg>
 <div className="gallery-stat-grid">{radarAxes.map(([k,n],i)=><div key={k}><span>{n}</span><strong>{stats[k]}</strong>{stats[k]!==base[k]&&<small>基础 {base[k]}</small>}<i style={{width:100*stats[k]/scale[i]+"%"}}/></div>)}</div></div><small>雷达各轴以首发英雄基础最大值为参照，若当前值超出则扩展该轴；不代表战力评分。虚线为基础属性。</small></>
}
function Skills({id,build}:{id:number;build?:HeroBuild}){
 const nodes=skillNodes(id),[selected,S]=useState("core"),[axis,A]=useState(0);
 const node=nodes.find(n=>n.key===selected)??nodes[0],g=skillGeometry(id,node,axis,build);
 const map=g?hexArea({q:0,r:0},Math.max(3,g.range+2)):[],cast=new Set(g?.cast.map(keyOf)),affected=new Set(g?.affected.map(keyOf));
 const px=(p:Axial)=>[Math.sqrt(3)*14*(p.q+p.r/2),21*p.r];
 const bound=g?Math.max(3,g.range+2)*25+17:1;
 return <div className="gallery-skills"><div className="gallery-skill-list">{nodes.map(n=><button key={n.key} aria-pressed={n.key===node.key} onClick={()=>{S(n.key);A(0)}}><small>Lv.{n.level} · {n.route===undefined?"基础":n.route===0?"路线 A":"路线 B"}{build&&treeState(n,build)==="locked"?" · 未解锁":""}</small><strong>{n.name}</strong></button>)}</div><section className="gallery-skill-detail"><small>{node.kind==="passive"?"被动天赋":node.kind==="core"?"核心技能":node.kind==="base"?"普通攻击":"主动技能"}</small><h3>{node.name}</h3><div className="gallery-meta">{node.ap!==undefined&&<span>{node.ap} 基础 AP</span>}{node.cd!==undefined&&<span>{node.cd} 基础冷却</span>}{g&&<span>{g.range===0?"自身施放":g.range+" 格示意射程"}</span>}</div><p>{node.desc}</p>{node.companion&&<p>由骸骨狼施放，使用伙伴自身 AP 与冷却。</p>}
 {g&&<><svg className="gallery-hex" role="img" aria-label="技能范围示意" viewBox={[-bound,-bound,bound*2,bound*2].join(" ")}>{map.map(p=>{const k=keyOf(p),[x,y]=px(p),a=affected.has(k),c=cast.has(k);return <polygon key={k} data-area={a?"effect":c?"range":"outside"} points={Array.from({length:6},(_,i)=>{const theta=(60*i-30)*Math.PI/180;return [x+13.2*Math.cos(theta),y+13.2*Math.sin(theta)].join(",")}).join(" ")} fill={a?"#ae8746":c?"#416658":"#27362c"} stroke={a?"#ffe09b":c?"#8db5a3":"#455647"} strokeWidth={a?1.25:.65}/>})}<circle r="8" fill="#a4d9e9" stroke="#20373b" strokeWidth="2"/><text textAnchor="middle" y="3.5" fill="#20373b" fontSize="9">人</text></svg><div className="gallery-legend"><span>● 施法者</span><span>■ 施法范围</span><span>■ 示例效果</span></div>{(g.shape==="ball"||g.shape==="line")&&<label>方向 <select aria-label="技能轴向" value={axis} onChange={e=>A(Number(e.target.value))}>{[0,1,2].map(i=><option key={i} value={i}>轴向 {i+1}</option>)}</select></label>}<small>{g.note} 空地图示意，非实战合法目标判定；地形、视野、状态、装备与天赋可能改变实际范围。</small></>}
 </section></div>
}
function GearSlots({id,context}:{id:number;context?:Context}){
 const build=context?.build,hidden=context?.owner!==undefined&&!build,s=build?gearSummary(id,build.equipment):null;
 return <><p>{hidden?"对手配装未公开，不显示装备细节。":build?"当前存档配装 · 只读":"图鉴基础模板 · 未配置装备"}</p>
 <div className="gallery-gear-grid">{slots.map(slot=>{const item=build?.equipment?.items?.[slot];return <div key={slot}><EquipmentIcon name={hidden?undefined:item?.name} slot={slot}/><div><small>{slot}</small><strong>{hidden?"未公开":item?item.name:"未装备"}</strong>{item&&<small>强化 +{item.level} / 已解锁 +{item.unlocked}</small>}{context?.onGear&&context.formal&&<button onClick={()=>context.onGear?.(slot)} aria-label={"配置"+slot}>配置</button>}</div></div>})}</div>
 {s&&<p>装备评分 {s.score}/100 · {s.effects.length?s.effects.join("、"):"无额外装备特效"}{build?.equipment?.medkit?" · 应急药包":""}</p>}
 {context?.onGear&&<button onClick={()=>context.onGear?.()}>{context.formal?"仓库配装":"模拟配装"}</button>}</>
}
export function HeroDetail({id,context,close,onNavigate}:{id:number;context?:Context;close:()=>void;onNavigate?:(id:number)=>void}){
 const dialog=useRef<HTMLDialogElement>(null),[tab,T]=useState<Tab>("属性"),[level,L]=useState(1),[route,R]=useState<0|1|null>(null);
 const h=roster[id],owned=context?.build,levelKnown=context?.level??owned?.level;
 const xpHero=owned&&context?.formal?context.data?.state?.signed?.find((v:any)=>v.id===id&&v.owner===context.data?.side):undefined;
 const preview=!context,simulated:HeroBuild={level,route,points:blankPoints(),...(id===1?{wolf:blankPoints()}: {})};
 useEffect(()=>{const el=dialog.current;el?.showModal();return()=>{if(el?.open)el.close()}},[]);
 useEffect(()=>{L(1);R(null)},[id]);
 const i=treeHeroIds.indexOf(id);
 return <dialog ref={dialog} className="hero-gallery-dialog" aria-label={h.name+"英雄详情"} onCancel={e=>{e.preventDefault();close()}}><div className="gallery-dialog-inner">
 <header className="gallery-detail-header"><div><small>{preview?"公共英雄图鉴":context?.ownerName??"待签约英雄"}{context?.formal?" · 正式资产":context?" · 测试选秀":""}</small><h1>{h.name}{levelKnown!==undefined?" · Lv."+levelKnown:""}</h1></div><div className="gallery-header-actions">{onNavigate&&<><button aria-label="上一位英雄" onClick={()=>onNavigate(treeHeroIds[(i+11)%12])}>‹</button><button aria-label="下一位英雄" onClick={()=>onNavigate(treeHeroIds[(i+1)%12])}>›</button></>}<button autoFocus onClick={close}>关闭详情 ×</button></div></header>
 <div className="gallery-detail-grid"><AnimationStage key={id} id={id}/><div className="gallery-detail-content">
 <nav className="gallery-tabs" aria-label="详情分类">{(["属性","技能","装备","科技树","履历"] as Tab[]).map(t=><button key={t} aria-pressed={tab===t} onClick={()=>T(t)}>{t}</button>)}</nav>
 {tab==="属性"&&<><h2>{owned?"当前存档属性":"基础属性"}</h2><p>每次行动 AP <b>{h.ap}</b> · 独立于移动力与速度</p>{context?.owner!==undefined&&!owned&&<p>对方成长与配装未公开；仅展示基础属性。</p>}<Radar id={id} build={owned}/>{id===1&&<><h3>召唤伙伴 · 骸骨狼 · {roster[8].ap} AP</h3><Radar id={8} build={owned}/></>}</>}
 {tab==="技能"&&<Skills key={id} id={id} build={owned}/>}
 {tab==="装备"&&<GearSlots id={id} context={context}/>}
 {tab==="科技树"&&<>{xpHero&&<ExperienceBar progress={experienceProgress(xpHero)}/>} {preview&&<label>模拟等级 <select aria-label="收藏馆模拟等级" value={level} onChange={e=>{L(Number(e.target.value));if(Number(e.target.value)<4)R(null)}}>{Array.from({length:8},(_,i)=><option key={i} value={i+1}>Lv.{i+1}</option>)}</select></label>}<HeroTree key={id} id={id} progress={preview?simulated:owned} onRoute={preview?R:undefined}/>{preview&&<small>图鉴模拟不消耗金币，也不更改存档。</small>}{context?.onTrain&&<button onClick={context.onTrain}>成长与天赋</button>}</>}
 {tab==="履历"&&<><h2>英雄生涯履历</h2>{context?.data?<CareerContent hero={id} data={context.data}/>:<p>在对应世界的已签约阵容打开详情，即可读取该赛季的可公开履历。</p>}</>}
 </div></div></div></dialog>
}
export default function HeroGallery({exit}:{exit:()=>void}){
 const [id,I]=useState<number|null>(null),[query,Q]=useState("");
 const filtered=treeHeroIds.filter(id=>{const h=roster[id];return h.name.includes(query)||("core" in h&&h.core.includes(query))});
 return <main className="economy-screen module-shell337 hero-gallery"><ModuleHeader title="英雄收藏馆" subtitle="12名英雄 · 独立图鉴" kind="book" exit={exit} back="返回大厅"/><div className="gallery-list-head"><p>选择英雄查看动作、技能、装备和科技树。</p><input aria-label="搜索英雄" placeholder="搜索英雄或核心技能" value={query} onChange={e=>Q(e.target.value.trim())}/></div><Workspace view={query} className="gallery-workspace337"><div className="gallery-wall">{filtered.map(id=>{const h=roster[id];return <button key={id} className="gallery-hero-card" style={{"--hero-accent":artAccent378(id)} as React.CSSProperties} onClick={()=>I(id)}><div className="gallery-card-art"><img src={heroImage(id)} alt=""/></div><strong>{h.name}</strong><small>{"core" in h?h.core:""}</small><span>HP {h.hp} · SPD {h.spd}</span></button>})}</div>{!filtered.length&&<p>没有符合搜索条件的英雄。</p>}</Workspace>{id!==null&&<HeroDetail id={id} close={()=>I(null)} onNavigate={I}/>}</main>
}
