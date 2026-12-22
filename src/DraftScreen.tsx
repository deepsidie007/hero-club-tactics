import GearEditor from "./GearEditor";
import {gearSummary} from "./equipment";
import React,{useState} from "react";
import {roster,help,costs,type Lineup} from "./hex";
import {pools,validLineup} from "./draft";
import {attributes,cap,defaultBuild,spent,growthCosts,validBuild,branchNodes,type HeroBuild,type Attribute} from "./growth";
import {heroImage} from "./BattleEffects";
export default function DraftScreen({side,locked,opponentReady,busy,submit,savedBuilds,saveScope}: {side:number;locked?:Lineup|null;opponentReady?:boolean;busy:boolean;submit:(l:Lineup)=>void;savedBuilds?:Record<number,HeroBuild>;saveScope?:string}){
 const [line,setLine]=useState<Lineup>({starters:[],bench:[]});
 const storage="hct.growth.309."+String(saveScope??"solo")+"."+side;
 const [builds,setBuilds]=useState<Record<number,HeroBuild>>(()=>{
  try{return {...Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(storage)||"{}")).filter(([id,b])=>pools[side].includes(Number(id))&&validBuild(Number(id),b))),...savedBuilds};}catch{return savedBuilds??{}}
 });
 const [edit,setEdit]=useState<number|null>(null);
 const [gearEdit,setGearEdit]=useState<number|null>(null);
 const build=(id:number)=>builds[id]??defaultBuild(id);
 const saveBuild=(id:number,b:HeroBuild)=>{if(!validBuild(id,b))return;setBuilds(old=>{const next={...old,[id]:b};try{localStorage.setItem(storage,JSON.stringify(next))}catch{}return next;});};
 const [kind,setKind]=useState<"starters"|"bench">("starters");
 const selected=locked??{...line,builds:Object.fromEntries([...line.starters,...line.bench].filter(id=>id!==8).map(id=>[id,build(id)]))};
 const editing=edit===null?null:build(edit);
 const attrNames:Record<Attribute,string>={hp:"生命",atk:"物攻",matk:"法攻",def:"物防",mdef:"法防"};
 const choose=(id:number)=>{
  if(locked)return;
  const next={starters:line.starters.filter(x=>x!==id),bench:line.bench.filter(x=>x!==id)};
  if(!selected[kind].includes(id)){
   if(next[kind].length>=(kind==="starters"?3:2))return;
   next[kind].push(id);
  }
  setLine(next);
 };
 const slots=(k:"starters"|"bench",n:number)=><div className="draft-slots">{Array.from({length:n},(_,i)=>{const id=selected[k][i];return <button key={i} disabled={!!locked||id===undefined} onClick={()=>setLine(old=>({...old,[k]:old[k].filter(x=>x!==id)}))}>{id===undefined?"空位":<><img src={heroImage(id)} alt=""/><span>{roster[id].name}</span></>}</button>})}</div>;
 return <section className="draft-board">
  <header><small>阵容准备 · {side===1?"蓝方":"红方"}</small><h1>选择你的出战阵容</h1><p>3 名首发 + 2 名替补。双方锁定后，才会进入竞技地图。</p></header>
  <div className="draft-selection"><div><button className={kind==="starters"?"chosen":""} onClick={()=>setKind("starters")}>首发 {selected.starters.length}/3</button>{slots("starters",3)}</div><div><button className={kind==="bench"?"chosen":""} onClick={()=>setKind("bench")}>替补 {selected.bench.length}/2</button>{slots("bench",2)}</div></div>
  <div className="draft-pool">{pools[side].map(id=>{const h=roster[id];const role=selected.starters.includes(id)?"首发":selected.bench.includes(id)?"替补":"";return <div className="draft-hero-wrap" key={id}><button onClick={()=>choose(id)} disabled={!!locked} className={role?"picked":""}><img src={heroImage(id)} alt=""/><strong>{h.name}</strong><small>{role||("core" in h?h.core:"")} · SPD {h.spd}</small><small>Lv.{(locked?.builds?.[id]??build(id)).level} · HP {h.hp} · MOV {h.mov} · RNG {h.rng}</small><p>{help[id]} ({costs[id]} AP)</p></button>{id!==8&&<><button className="growth-open" disabled={!!locked} onClick={()=>setEdit(id)}>成长与天赋</button><button className="growth-open" disabled={!!locked} onClick={()=>setGearEdit(id)}>装备 · {gearSummary(id,build(id).equipment).score}/100</button></>}{id>=9&&<small>第三批测试英雄</small>}</div>})}</div>
  {edit!==null&&editing&&<div className="growth-backdrop" onClick={()=>setEdit(null)}><section className="growth-modal" role="dialog" aria-modal="true" aria-label="英雄成长" onClick={e=>e.stopPropagation()}>
  <header><img src={heroImage(edit)} alt=""/><div><h2>{roster[edit].name} · Lv.{editing.level}</h2><small>练习培养方案 · 不扣真实经营金币</small></div><button aria-label="关闭成长" onClick={()=>setEdit(null)}>×</button></header>
  <div className="growth-level"><strong>等级 {editing.level}/8</strong><span>累计升级成本 {growthCosts[editing.level-1]}G</span><button disabled={editing.level===1} onClick={()=>{const level=editing.level-1;const b={...editing,level,route:level<4?null:editing.route} as HeroBuild;if(spent(b)>level-1){b.points=defaultBuild(edit).points;if(edit===1)b.wolf=defaultBuild(edit).wolf;}saveBuild(edit,b)}}>降一级</button><button disabled={editing.level===8} onClick={()=>saveBuild(edit,{...editing,level:editing.level+1,route:editing.level===3?0:editing.route})}>模拟升级 {editing.level<8?"+"+(growthCosts[editing.level]-growthCosts[editing.level-1])+"G":""}</button></div>
  <h3>自由加点 · 剩余 {editing.level-1-spent(editing)}</h3>
  {[edit,...(edit===1?[8]:[])].map(id=><div key={id}><b>{roster[id].name}</b><div className="growth-attrs">{attributes.map(k=>{const pts=id===8?editing.wolf!:editing.points;const n=pts[k];const update=(delta:number)=>saveBuild(edit,{...editing,[id===8?"wolf":"points"]:{...pts,[k]:n+delta}});return <div key={k}><span>{attrNames[k]} <b>{roster[id][k]+n*(k==="hp"?5:1)}</b><small> +{n*(k==="hp"?5:1)} / +{cap(id,k)*(k==="hp"?5:1)}</small></span><button disabled={!n} onClick={()=>update(-1)}>−</button><button disabled={n>=cap(id,k)||spent(editing)>=editing.level-1} onClick={()=>update(1)}>+</button></div>})}</div></div>)}
  <h3>双路线天赋 <small>Lv.4 选路线 · Lv.6/8 解锁节点</small></h3>
  <div className="growth-routes">{(roster[edit] as any).routes.map((r:any,i:0|1)=><div key={i} className={editing.route===i?"selected":""}><button disabled={editing.level<4} onClick={()=>saveBuild(edit,{...editing,route:i})}>{r.name} {editing.route===i?"✓":""}</button>{r.skills.map((name:string,j:number)=>{const lv=4+j*2;const node=branchNodes[edit]?.find(n=>n.route===i&&n.level===lv);return <p key={name}><b>Lv.{lv} {name}</b><small>{!node?"规则档案 · 尚未接入战斗":editing.level>=lv&&editing.route===i?"已解锁 · "+node.desc:node.desc}</small></p>})}</div>)}</div>
  <footer><small>正式升级与重置费用以规则为准：属性30G、路线50G；本界面仅用于练习，不改变俱乐部资金。</small><button onClick={()=>setEdit(null)}>保存方案</button></footer></section></div>}
  {gearEdit!==null&&<GearEditor id={gearEdit} build={build(gearEdit)} close={()=>setGearEdit(null)} save={b=>saveBuild(gearEdit,b)}/>}
  <footer><span>对方：{opponentReady?"已锁定":"阵容保密"}</span><button disabled={busy||!!locked||!validLineup(side,selected)} onClick={()=>submit(selected)}>{locked?"等待对手确认":"确认阵容 · 开始战斗"}</button></footer>
 </section>
}
