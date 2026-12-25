import {SkillIcon} from "./SkillIcon345";
import {Workspace} from "./ModuleWorkspace";
import React,{useState,useEffect} from "react";
import {heroTree,treeState,growthSummary,treeHeroIds,type TreeProgress,type TreeNode} from "./heroTree";
import {ModuleHeader} from "./ClubVisual";
import {heroImage} from "./BattleEffects";
import {roster} from "./hex";
const stateLabel={unlocked:"已解锁",locked:"等级未达",choice:"待选路线",other:"另一条路线",preview:"图鉴预览"};
export default function HeroTree({id,progress,onRoute,upgradeChoice=false}:{id:number;progress?:TreeProgress;onRoute?:(route:0|1)=>void;upgradeChoice?:boolean}){
 const tree=heroTree(id),[focused,F]=useState("core"),[advanced,A]=useState(true);
 useEffect(()=>{F("core");A(true)},[id]);
 const nodes=[...tree.trunk,...tree.routes.flatMap(r=>r.nodes)],node=nodes.find(n=>n.key===focused)??tree.trunk[1];
 const info=progress?growthSummary(progress.level):null;
 const button=(n:TreeNode)=>{const state=treeState(n,progress);return <button type="button" key={n.key} className={"tree-node tree-"+state+(node.key===n.key?" tree-focus":"")} aria-pressed={node.key===n.key} onClick={()=>F(n.key)}><span className="tree-level">Lv.{n.level}</span><span className="tree-name"><SkillIcon id={id} kind={n.kind==="base"?"base":n.kind==="points"?"points":n.kind==="passive"?"passive":"hero"}/>{n.name}</span><small>{stateLabel[state]}</small></button>};
 return <section className="hero-tree hero-tree-vertical346" aria-label={tree.name+" 科技树"}>
 <div className="tree-heading"><div><h3>英雄科技树</h3><small>{info?"Lv."+info.level+" · 累计 "+info.points+" 属性点 · "+info.cost+"G":"完整技能图鉴 · 不修改存档"}</small></div><button type="button" aria-expanded={advanced} onClick={()=>{if(advanced&&node.level>4)F("core");A(!advanced)}}>{advanced?"收起6/8级":"展开6/8级"}</button></div>
 <div className="tree-layout346"><div className="tree-flow346"><div className="tree-trunk">{tree.trunk.map((n,i)=><React.Fragment key={n.key}>{i>0&&<span className="tree-arrow" aria-hidden="true"/>}{button(n)}</React.Fragment>)}</div>
 <div className="tree-fork" aria-hidden="true"><i/><i/><i/></div>
 <div className="tree-branches">{tree.routes.map(r=><div key={r.route} className={"tree-branch branch-"+r.route+(progress?.route===r.route?" branch-selected":"")}><header><b>{r.name}</b>{progress?.route===r.route&&<small>已选择</small>}</header>{onRoute&&<button type="button" className="tree-select" disabled={(!upgradeChoice&&(progress?.level??0)<4)||progress?.route===r.route} onClick={()=>{onRoute(r.route);F("route"+r.route+"-4")}}>{progress?.route===r.route?"当前路线":upgradeChoice?"升至Lv.4并选择":"选择此路线"}</button>}{r.nodes.filter(n=>advanced||n.level===4).map((n,i)=><React.Fragment key={n.key}>{i>0&&<span className="tree-down" aria-hidden="true"/>}{button(n)}</React.Fragment>)}</div>)}</div></div>
 <article className="tree-detail" aria-live="polite"><div><span>Lv.{node.level} · {node.kind==="passive"?"被动天赋":node.kind==="points"?"成长":node.kind==="core"?"核心技能":node.kind==="active"?"主动技能":"基础能力"}</span><h4 className="skill-title345"><SkillIcon id={id} kind={node.kind==="base"?"base":node.kind==="points"?"points":node.kind==="passive"?"passive":"hero"}/>{node.name}</h4><p>{node.desc}</p>{node.companion&&<small>此技能由骸骨狼施放，使用狼的AP与冷却。</small>}</div><div className="tree-meta">{node.ap!==undefined&&<span>{node.ap} 基础AP</span>}{node.cd!==undefined&&<span>基础冷却 {node.cd}</span>}{node.range!==undefined&&<span>基础范围 {node.range} 格</span>}<span>{stateLabel[treeState(node,progress)]}</span></div></article></div>
 </section>
}
export function HeroTreeCatalog({exit}:{exit:()=>void}){
 const [id,I]=useState(0),[level,L]=useState(1),[route,R]=useState<0|1|null>(null);
 return <main className="economy-screen module-shell337 tree-catalog"><ModuleHeader title="英雄科技树" subtitle="12英雄图鉴 · 培养预览" kind="book" exit={exit} back="返回大厅"/>
 <Workspace className="tree-workspace337"><div className="tree-catalog-layout"><nav aria-label="选择英雄">{treeHeroIds.map(n=><button type="button" key={n} className={id===n?"tree-hero-selected":""} aria-pressed={id===n} onClick={()=>{I(n);R(null)}}><img src={heroImage(n)} alt=""/><span>{roster[n].name}</span></button>)}</nav>
 <article className="tree-catalog-content"><div className="tree-portrait"><div className="club-hero-stage"><img src={heroImage(id)} alt=""/></div><div><h2>{roster[id].name}</h2><label>模拟等级 <select aria-label="模拟等级" value={level} onChange={e=>{L(Number(e.target.value));if(Number(e.target.value)<4)R(null)}}>{Array.from({length:8},(_,i)=><option value={i+1} key={i}>Lv.{i+1}</option>)}</select></label></div></div><small>图鉴模拟不消耗金币，不修改任何英雄存档。</small><HeroTree key={id} id={id} progress={{level,route}} onRoute={R}/></article></div></Workspace></main>
}
