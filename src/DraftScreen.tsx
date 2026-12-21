import React,{useState} from "react";
import {roster,help,costs,type Lineup} from "./hex";
import {pools,validLineup} from "./draft";
import {heroImage} from "./BattleEffects";
export default function DraftScreen({side,locked,opponentReady,busy,submit}: {side:number;locked?:Lineup|null;opponentReady?:boolean;busy:boolean;submit:(l:Lineup)=>void}){
 const [line,setLine]=useState<Lineup>({starters:[],bench:[]});
 const [kind,setKind]=useState<"starters"|"bench">("starters");
 const selected=locked??line;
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
  <div className="draft-pool">{pools[side].map(id=>{const h=roster[id];const role=selected.starters.includes(id)?"首发":selected.bench.includes(id)?"替补":"";return <button key={id} onClick={()=>choose(id)} disabled={!!locked} className={role?"picked":""}><img src={heroImage(id)} alt=""/><strong>{h.name}</strong><small>{role||("core" in h?h.core:"")} · SPD {h.spd}</small><small>HP {h.hp} · MOV {h.mov} · RNG {h.rng}</small><p>{help[id]} ({costs[id]} AP)</p></button>})}</div>
  <footer><span>对方：{opponentReady?"已锁定":"阵容保密"}</span><button disabled={busy||!!locked||!validLineup(side,selected)} onClick={()=>submit(selected)}>{locked?"等待对手确认":"确认阵容 · 开始战斗"}</button></footer>
 </section>
}
