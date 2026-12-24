import {Workspace} from "./ModuleWorkspace";
import React,{useState,useEffect,useRef} from "react";
import {ClubIcon,Crest,ModuleHeader} from "./ClubVisual";
import {facilities,facilityArt,facilityPosition,levelOf,parseScenarioMoney,summarizePlan,type FacilityId,type Level,type Plan,type Facility} from "./clubFacilities";
import {money} from "./economyClient";
import {roster} from "./hex";
import {heroImage} from "./BattleEffects";
type Api=(path:string,data?:object)=>Promise<any>;
type Props={world:any;api:Api;exit:()=>void;open:(target:string)=>void};
const gold=(c:number|null|undefined)=>c==null?"—":money(c).replace(/\.00$/,"")+" G";
function Art({id,level,className=""}:{id:FacilityId;level:Level;className?:string}){
 const p=facilityPosition(id,level);return <div aria-hidden="true" className={"facility-art333 "+className} style={{backgroundImage:`url(${facilityArt})`,backgroundPosition:`${p.x}% ${p.y}%`}}/>
}
function PlanDialog({f,entry,close,commit,open,available}:{f:Facility;entry:Plan[FacilityId];close:()=>void;commit:(entry:NonNullable<Plan[FacilityId]>)=>void;open:(target:string)=>void;available:number|null}){
 const ref=useRef<HTMLDialogElement>(null);
 const [level,L]=useState<Level>(entry?.level??1),[cost,C]=useState(entry?.cost==null?"":String(entry.cost/100)),[income,I]=useState(entry?.perMatch==null?"":String(entry.perMatch/100));
 const costN=parseScenarioMoney(cost),incomeN=parseScenarioMoney(income),invalid=(cost.trim()!==""&&costN===null)||(income.trim()!==""&&incomeN===null);
 useEffect(()=>{const el=ref.current;el?.showModal();return()=>{if(el?.open)el.close()}},[]);
 const switchLevel=(n:Level)=>{if(n!==level){L(n);C("");I("")}};
 return <dialog ref={ref} className="facility-dialog333" aria-label={f.name+"详情"} onCancel={e=>{e.preventDefault();close()}}><div className="facility-dialog-inner333">
  <header><div className="facility-head333"><ClubIcon kind={f.icon}/><div><small>设施规划 · 视觉预览</small><h1>{f.name}</h1></div></div><button autoFocus onClick={close}>关闭详情 ×</button></header>
  <div className="facility-detail-grid333"><section className="facility-large-stage333"><Art id={f.id} level={level}/><div className="facility-stage-caption333"><span>预览等级 Lv.{level}</span><strong>{f.labels[level-1]}</strong></div><div className="facility-levels333" aria-label="预览等级">{([1,2,3,4] as Level[]).map(n=><button key={n} aria-pressed={level===n} onClick={()=>switchLevel(n)}>Lv.{n}</button>)}</div><button disabled={level===4} onClick={()=>switchLevel(levelOf(level+1))}>{level===4?"已达展示上限":"模拟升一级"}</button></section>
  <section className="facility-information333"><h2>设施用途</h2><p>{f.purpose}</p><button className="facility-action333" onClick={()=>open(f.route)}>{f.id==="healing"?"查看英雄资料（无医疗功能）":f.id==="hall"?"查看资金流水":f.id==="training"?"进入12人测试选秀":f.id==="forge"?"进入锻造工坊":f.id==="academy"?"查看英雄科技树":"进入测试赛事与荣誉"}</button>
  <div className="facility-scenario333"><h2>升级预算推演</h2><p>当前没有已确认的设施价格或收益。可填写自己的假设，按10场正规赛计算；不会影响真实资产。</p><label>从 Lv.1 到 Lv.{level} 的预估总费用（G）<input aria-label="预估总费用" inputMode="decimal" value={cost} onChange={e=>C(e.target.value)} placeholder="尚未确定"/></label><label>假设每场净收益（G）<input aria-label="假设每场净收益" inputMode="decimal" value={income} onChange={e=>I(e.target.value)} placeholder="尚未确定"/></label>
   {invalid&&<p role="alert">请填非负金额，最多两位小数。</p>}
   <dl><div><dt>当前可用经营资金</dt><dd>{gold(available)}</dd></div><div><dt>10场假设收益</dt><dd>{incomeN===null?"待填写":gold(incomeN*10)}</dd></div><div><dt>扣除假设费用后净收益</dt><dd>{costN===null||incomeN===null?"待填写":gold(incomeN*10-costN)}</dd></div></dl>
   <button className="facility-action333" disabled={invalid} onClick={()=>{commit({level,cost:level===1?null:costN,perMatch:level===1?null:incomeN});close()}}>{level===1?"取消此设施升级预案":"保存升级预案（仅本次页面）"}</button><small>升级预案仅在本次总部页面保留，不写入服务器。</small>
  </div></section></div>
 </div></dialog>
}
export default function ClubCampus({world,api,exit,open}:Props){
 const [data,D]=useState<any>(null),[error,E]=useState(""),[loading,B]=useState(true),[selected,S]=useState<FacilityId|null>(null),[plan,P]=useState<Plan>({});
 const seq=useRef(0),mounted=useRef(true);
 async function refresh(){const ticket=++seq.current;B(true);E("");try{const d=await api("worlds/"+world.id+"/club-overview");if(mounted.current&&ticket===seq.current)D(d)}catch(e){if(mounted.current&&ticket===seq.current){D(null);E((e as Error).message)}}finally{if(mounted.current&&ticket===seq.current)B(false)}}
 useEffect(()=>{mounted.current=true;refresh();return()=>{mounted.current=false;seq.current++}},[world.id]);
 const wallet=data?.wallet,trial=data?.trial,formal=data?.formal;
 const planTotals=summarizePlan(plan,wallet?.available??null);
 const f=facilities.find(x=>x.id===selected);
 return <main className="economy-screen module-shell337 club-campus333"><ModuleHeader title={(data?.club??world.club)+" · 俱乐部总部"} subtitle={(data?.name??world.name)+" · 俱乐部管理"} kind="flag" slot={world.slot} exit={exit} back="返回大厅"/>
 <div className="campus-toolbar333"><span>{(data?.players??world.players)===2?"两家俱乐部已加入":"等待另一家俱乐部加入"}</span><span>{data?data.formalEnabled?"正式赛季可用":"正式赛季待开放":""}</span><button disabled={loading} onClick={refresh}>刷新总览</button></div>
 {error&&<p role="alert">总览读取失败：{error}。设施外观仍可预览，资金以最新服务器信息为准。</p>}
 {loading&&!data&&<p role="status">读取俱乐部资产…</p>}
 <section className="campus-wallet333" aria-label="正式资产快照">{[["经营资金",gold(wallet?.balance),"coin"],["可用金币",gold(wallet?.available),"coin"],["拍卖冻结",gold(wallet?.frozen),"market"],["独立选秀资金",wallet?wallet.draft+" G":"—","flag"],["装备资产",wallet?wallet.items+" 件":"—","forge"],["锻造材料",wallet?wallet.fragments+" 碎片 / "+wallet.cores+" 核心":"—","charm"]].map(([label,value,icon])=><div key={label}><ClubIcon kind={icon}/><small>{label}</small><strong>{value}</strong></div>)}</section>
 <Workspace className="campus-workspace337"><div className="campus-layout333"><section className="campus-main333"><div className="campus-title333"><div><h2>俱乐部设施</h2><p>点击建筑进入大屏详情与升级预案。</p></div><Crest slot={world.slot}/></div>
 <div className="campus-map333">{facilities.map(f=><button key={f.id} className="campus-building333" aria-label={f.name+"详情"} onClick={()=>S(f.id)}><Art id={f.id} level={plan[f.id]?.level??1}/><div><strong>{f.name}</strong><small>{f.desc}</small><span>{plan[f.id]?.level&&plan[f.id]!.level>1?"预案 Lv."+plan[f.id]!.level:"查看设施"}</span></div></button>)}</div></section>
 <aside className="campus-side333">
 <section className="campus-panel333"><h2>12英雄测试赛季</h2><p>{trial?trial.phase:"—"}{trial?.exists?" · 第"+trial.number+"季":""}</p><div className="campus-mini333"><div><strong>{trial?.heroes.length??"—"}/7</strong><small>已签约英雄</small></div><div><strong>{trial?.completed??"—"}/10</strong><small>常规赛进度</small></div><div><strong>{trial?.points??"—"}</strong><small>赛季积分</small></div></div>{trial?.heroes.length>0&&<div className="campus-roster333">{trial.heroes.map((h:any)=><span key={h.id} title={roster[h.id]?.name}><img alt={roster[h.id]?.name} src={heroImage(h.id)}/><small>Lv.{h.level}</small></span>)}</div>}
 <p>累计冠军 {trial?.champions??"—"} · 共同冠军 {trial?.shared??"—"} · 已归档 {trial?.archived??"—"} 季</p><p>测试钱包：{trial?.cash==null?"未开启":trial.cash+" G"} · 选秀 {trial?.draft==null?"—":trial.draft+" G"}</p><button onClick={()=>open("season")}>进入赛事中心</button><button onClick={()=>open("recruit")}>签约及培养</button></section>
 <section className="campus-panel333"><h2>正式赛事</h2><p>{data?.formalEnabled?formal?.phase??"待开启":"正式赛事未开放；测试成绩不计入永久资产。"}</p>{formal&&<p>正式阵容 {formal.heroes.length} 人 · 常规赛 {formal.completed}/10</p>}<button disabled={!data?.formalEnabled} onClick={()=>open("formal")}>进入正式赛事</button></section>
 <section className="campus-panel333"><h2>设施升级预案</h2><p>{planTotals.count} 座设施已规划 · 仅本次页面</p><dl><div><dt>已填写费用合计</dt><dd>{gold(planTotals.knownCost)}{planTotals.unknownCosts?" + 待定":""}</dd></div><div><dt>假设剩余可用金币</dt><dd>{gold(planTotals.remaining)}</dd></div><div><dt>10场假设净收益</dt><dd>{gold(planTotals.net)}</dd></div></dl>{planTotals.remaining!==null&&planTotals.remaining<0&&<p role="status">假设预算超出可用经营资金。</p>}<small>预案不扣除金币、不解锁能力、不写入存档。</small><button disabled={!planTotals.count} onClick={()=>P({})}>清空预案</button></section>
 </aside></div></Workspace>
 {f&&<PlanDialog key={f.id} f={f} entry={plan[f.id]} close={()=>S(null)} commit={entry=>P(old=>({...old,[f.id]:entry}))} open={open} available={wallet?.available??null}/>}
 </main>
}
