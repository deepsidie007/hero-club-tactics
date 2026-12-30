import React,{useState} from "react";
import {mapDef,onBoard,type MapId} from "./mapFeatures";
import {allCenters} from "./battleMapMath";
import {roster} from "./hex";
import {heroImage} from "./BattleEffects";
import {deploymentChoice373} from "./operations373";
import "./deployment380.css";

type Picks=(number|undefined)[];
export default function DeploymentMap({mapId,side,ids,picks,locked,update}:{mapId:MapId;side:0|1;ids:number[];picks:Picks;locked:boolean;update:(p:Picks)=>void}){
 const board=mapDef(mapId),home=side===0?"blue":"red";
 const cells=board.tiles.flatMap((t,k)=>onBoard(mapId,k)?[{...t,k,...allCenters[k]}]:[]);
 const starts=cells.filter(t=>t.ap&&t.spawn===home);
 const [active,setActive]=useState(Math.max(0,ids.findIndex((_,i)=>picks[i]===undefined)));
 const w=2*Math.max(...cells.map(t=>Math.abs(t.x)))+80,h=2*Math.max(...cells.map(t=>Math.abs(t.y)))+80;
 function place(i:number,value:string){
  if(locked)return;
  const next=deploymentChoice373(picks,i,value,mapId,side,ids.length as 1|3|5);
  update(next);
  const free=next.findIndex(v=>v===undefined);
  setActive(value&&free>=0?free:i);
 }
 return <div className="dm380">
 <div><strong>{board.name} · {side?"红方":"蓝方"}出生区</strong>
 <div className="dmBoard" style={{aspectRatio:w+"/"+h}}>
 <svg viewBox={[-w/2,-h/2,w,h].join(" ")} width="100%" aria-hidden="true">
 {cells.map(t=>{
 const feature=board.features.find(f=>f.pos===t.k);
 const mark=feature?({wall:"墙",portal:"传",trap:"刺",spring:"泉"})[feature.kind]:t.zone&&ids.length>1?"◆":t.spawn?"营":t.terrain==="山地"?"▲":t.terrain==="森林"?"♠":t.terrain==="桥梁"?"═":"";
 return <g key={t.k} transform={`translate(${t.x} ${t.y})`}>
 <polygon points="0,-32 31,-17 31,17 0,32 -31,17 -31,-17" fill={t.spawn?(t.spawn==="blue"?"#386a89":"#914e4c"):t.zone&&ids.length>1?"#98773e":!t.ap?"#24536a":t.terrain==="山地"?"#726f62":t.terrain==="森林"?"#315343":"#486650"}/>
 <text textAnchor="middle" y="9" fontSize="26" fill="#e5ddbd">{mark}</text></g>})}
 </svg>
 {starts.map(t=>{
 const i=picks.indexOf(t.k),name=i<0?"空位":roster[ids[i]].name;
 return <button type="button" key={t.k} className="dmCell" aria-label={name+" ("+t.q+", "+t.r+")"} title={name+" ("+t.q+", "+t.r+")"} disabled={locked} aria-pressed={active===i} style={{left:50+100*t.x/w+"%",top:50+100*t.y/h+"%",width:6100/w+"%"}} onClick={()=>i>=0?setActive(i):place(active,String(t.k))}>
 {i<0?"+":<img alt="" src={heroImage(ids[i])}/>}</button>})}
 </div>
 <small>＋ 可选出生格　营 对方出生区　{ids.length>1?"◆ 祭坛":""}　▲ 山地</small></div>
 <div><strong aria-live="polite">{locked?"部署已锁定": "正在安排 · "+roster[ids[active]].name}　{picks.filter(v=>v!==undefined).length}/{ids.length}</strong>
 <p>先选英雄，再点地图上的＋。点已放置的英雄可重新选位，清空坐标可腾出格子。</p>
 {ids.map((id,i)=><div className="dmRow" key={id} data-active={i===active}>
 <button type="button" disabled={locked} aria-pressed={active===i} onClick={()=>setActive(i)}><img alt="" src={heroImage(id)}/>{roster[id].name}</button>
 <select aria-label={roster[id].name+"出生格"} disabled={locked} value={picks[i]??""} onFocus={()=>setActive(i)} onChange={e=>place(i,e.target.value)}>
 <option value="">选择出生格</option>{starts.map(t=><option key={t.k} value={t.k} disabled={picks.includes(t.k)&&picks[i]!==t.k}>({t.q}, {t.r})</option>)}</select></div>)}</div></div>
}
