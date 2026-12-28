import {permanentResearchNodes,permanentResearchReport,type PermanentResearchData} from "./facilityResearch353";
import React,{useState} from "react";
import {facilities,type FacilityId,type Level} from "./clubFacilities";
import {researchNodes,researchReport,researchUnlocked,type ResearchData,type ResearchSelection} from "./facilityResearch345";
import {treeHeroIds} from "./heroTree";
import {roster} from "./hex";
import {MAPS,type MapId} from "./mapFeatures";
import {slots} from "./equipment";
export default function FacilityResearch({id,current,data,permanent=false}:{id:FacilityId;current?:Level;data:PermanentResearchData;permanent?:boolean}){
 const [selected,S]=useState<Level>(1),[selection,X]=useState<ResearchSelection>({});const nodes=permanent?permanentResearchNodes:researchNodes;const node=nodes[id][selected-1];
 const active=researchUnlocked(current,selected),report=active?(permanent?permanentResearchReport(id,selected,data,selection):researchReport(id,selected,data,selection)):null;
 const set=(key:keyof ResearchSelection,value:any)=>X(old=>({...old,[key]:value}));
 const options=(label:string,value:string|number,change:(v:string)=>void,values:{value:string|number;label:string}[])=><label className="research-filter345">{label}<select aria-label={label} value={value} onChange={e=>change(e.target.value)}>{values.map(v=><option key={v.value} value={v.value}>{v.label}</option>)}</select></label>;
 const levelOptions=(max:number)=>Array.from({length:max},(_,i)=>({value:i+1,label:"Lv."+(i+1)}));
 const heroOptions=treeHeroIds.map(n=>({value:n,label:roster[n].name}));
 const signed=((permanent?data.permanent:data.trial)?.heroes??[]).map(n=>({value:n.id,label:roster[n.id]?.name??"未知英雄"}));
 return <div className="facility-research345" aria-label="建筑科技树">
 <header><h2>建筑科技树</h2><span>{current??0}/4 已解锁</span></header>
 <div className="research-road345">{nodes[id].map((n,i)=>{const level=(i+1) as Level,unlocked=researchUnlocked(current,level);return <button key={level} aria-pressed={selected===level} aria-label={"科技 Lv."+level+" "+n.title} data-research-unlocked={unlocked} onClick={()=>{S(level);X({})}}><small>Lv.{level} · {unlocked?"已解锁":"未解锁"}</small><strong>{n.title}</strong></button>})}</div>
 <div className="research-detail345" aria-live="polite"><h3>{node.title}</h3><p>{node.description}</p>
 {!active?<p className="research-locked345">需要建筑 Lv.{selected}，达到等级后开放研究工具。预览不会解锁功能。</p>:<>
 <div className="research-filters345">
 {id==="hall"&&selected===3&&<>{options("目标建筑",selection.building??"hall",v=>set("building",v),facilities.map(f=>({value:f.id,label:f.name})))}{options("目标建筑等级",selection.level??4,v=>set("level",Number(v)),levelOptions(4))}</>}
 {id==="training"&&selected===3&&signed.length>0&&options("培养英雄",selection.hero??signed[0].value,v=>set("hero",Number(v)),signed)}
 {id==="training"&&selected>=3&&options("目标英雄等级",selection.level??8,v=>set("level",Number(v)),levelOptions(8))}
 {id==="forge"&&selected>=3&&options("装备部位",selection.slot??slots[0],v=>set("slot",v),slots.map(s=>({label:s,value:s})))}
 {id==="academy"&&(selected===2||selected===4)&&options(selected===4?"英雄 A":"研究英雄",selection.hero??treeHeroIds[0],v=>set("hero",Number(v)),heroOptions)}
 {id==="academy"&&selected===4&&options("英雄 B",selection.otherHero??treeHeroIds[1],v=>set("otherHero",Number(v)),heroOptions)}
 {id==="academy"&&selected===3&&options("研究地图",selection.map??"river",v=>set("map",v as MapId),Object.values(MAPS).map(m=>({value:m.id,label:m.name})))}
 {id==="healing"&&(selected===2||selected===4)&&options("参赛赛制",selection.team??3,v=>set("team",Number(v)),[1,3,5].map(n=>({value:n,label:n+"V"+n})))}
 </div>
 {report&&<><dl className="research-facts345">{report.facts.map(f=><div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>{report.rows&&<div className="research-rows345">{report.rows.length?report.rows.map((r,i)=><div key={i}><b>{r.label}</b><span>{r.detail}</span></div>):<small>暂无对应记录。</small>}</div>}{report.note&&<small>{report.note}</small>}</>}
 </>}
 </div>
 <small>{permanent?"永久建筑 · 研究工具使用真实俱乐部数据，不改变收益、战斗属性或培养价格。":"独立建设测试 · 仅提供只读管理辅助，无收益、战斗属性或正式资产变化。"}</small>
 </div>
}
