import {ReleaseAudit374} from "./ReleaseAudit374";
import {benefitText} from "./facilityBenefits354";
import {FacilityXP} from "./Experience352";
import FacilityResearch from "./FacilityResearch345";
import type {PermanentResearchData} from "./facilityResearch353";
import type {PermanentFacility} from "./facility353";
import {Workspace} from "./ModuleWorkspace";
import {ClubTodos373} from "./Operations373";
import React,{useState,useEffect,useRef} from "react";
import {ClubIcon,Crest,ModuleHeader} from "./ClubVisual";
import {facilities,facilityArt,facilityPosition,levelOf,parseScenarioMoney,summarizePlan,type FacilityId,type Level,type Plan,type Facility} from "./clubFacilities";
import {nextFacilityCost,type FacilityTrial} from "./facilityTrial344";
import {money} from "./economyClient";
import {roster} from "./hex";
import {heroImage} from "./BattleEffects";
type Construction=Pick<FacilityTrial,"levels"|"history"|"spent"|"balance">;
const fromPermanent=(v:PermanentFacility):Construction=>({levels:v.levels,history:v.history,spent:v.spent,balance:v.wallet.available/100});
type Api=(path:string,data?:object)=>Promise<any>;
type Props={world:any;api:Api;exit:()=>void;open:(target:string)=>void};
const gold=(c:number|null|undefined)=>c==null?"—":money(c).replace(/\.00$/,"")+" G";
function Art({id,level,className=""}:{id:FacilityId;level:Level;className?:string}){
 const p=facilityPosition(id,level);return <div aria-hidden="true" className={"facility-art333 "+className} style={{backgroundImage:`url(${facilityArt})`,backgroundPosition:`${p.x}% ${p.y}%`}}/>
}
function PlanDialog({f,entry,close,commit,open,available,construction,upgrade,researchData,permanentMode}:{f:Facility;entry:Plan[FacilityId];close:()=>void;commit:(entry:NonNullable<Plan[FacilityId]>)=>void;open:(target:string)=>void;available:number|null;construction:Construction|null;upgrade:(id:FacilityId,expected:Level,requestId:string)=>Promise<Construction>;researchData:PermanentResearchData;permanentMode:boolean}){
 const ref=useRef<HTMLDialogElement>(null);
 const current=construction?.levels[f.id]??1;const nextCost=nextFacilityCost(current);
 const [confirm,Q]=useState(false),[busy,U]=useState(false),[feedback,F]=useState(""),[failed,X]=useState(false);
 const pending=useRef<{id:string;expected:Level}|null>(null), lock=useRef(false);
 const [level,L]=useState<Level>(entry?.level??current),[cost,C]=useState(entry?.cost==null?"":String(entry.cost/100)),[income,I]=useState(entry?.perMatch==null?"":String(entry.perMatch/100));
 const costN=parseScenarioMoney(cost),incomeN=parseScenarioMoney(income),invalid=(cost.trim()!==""&&costN===null)||(income.trim()!==""&&incomeN===null);
 useEffect(()=>{const el=ref.current;el?.showModal();return()=>{if(el?.open)el.close()}},[]);
 async function doUpgrade(){
 if(lock.current||!construction||nextCost===null||construction.balance<nextCost)return;
 lock.current=true;U(true);F("");X(false);
 const request=pending.current??{id:crypto.randomUUID(),expected:current};pending.current=request;
 try{const next=await upgrade(f.id,request.expected,request.id);L(next.levels[f.id]);F("升级已保存 · Lv."+next.levels[f.id]);Q(false);pending.current=null}
 catch(e){F((e as Error).message+"。若请求未确认，可重试同一订单或关闭后刷新总览。");X(true)}
 finally{lock.current=false;U(false)}
 }
 const safeClose=()=>{if(!lock.current)close()};
 const switchLevel=(n:Level)=>{if(n!==level){L(n);C("");I("")}};
 return <dialog ref={ref} className="facility-dialog333" aria-label={f.name+"详情"} onCancel={e=>{e.preventDefault();safeClose()}}><div className="facility-dialog-inner333">
  <header><div className="facility-head333"><ClubIcon kind={f.icon}/><div><small>{permanentMode?"设施建设 · 永久俱乐部":"设施建设 · 独立测试"}</small><h1>{f.name}</h1></div></div><button autoFocus disabled={busy} onClick={safeClose}>关闭详情 ×</button></header>
  <div className="facility-detail-grid333"><section className="facility-large-stage333"><Art id={f.id} level={level}/><div className="facility-stage-caption333"><span>预览等级 Lv.{level}</span><strong>{f.labels[level-1]}</strong></div><div className="facility-levels333" aria-label="预览等级">{([1,2,3,4] as Level[]).map(n=><button key={n} aria-pressed={level===n} onClick={()=>switchLevel(n)}>Lv.{n}</button>)}</div><button disabled={level===4} onClick={()=>switchLevel(levelOf(level+1))}>{level===4?"已达展示上限":"模拟升一级"}</button></section>
  <section className="facility-information333"><div className="facility-build344"><h2>建筑升级</h2><dl><div><dt>已建成等级</dt><dd>Lv.{current}</dd></div><div><dt>{permanentMode?"可用经营金币":"独立建设测试资金"}</dt><dd>{construction?construction.balance+" G":"—"}</dd></div><div><dt>下级费用</dt><dd>{nextCost===null?"已满级":nextCost+" G"}</dd></div></dl>
 {!construction?<p>尚未读取建设存档，请刷新总览。</p>:nextCost===null?<p>已达最高等级 Lv.4。</p>:<><button className="facility-action333 upgrade344" disabled={busy||construction.balance<nextCost} onClick={()=>{if(confirm)void doUpgrade();else Q(true)}}>{busy?"正在保存…":confirm?failed?"重试同一升级请求":permanentMode?"确认扣除经营金币":"确认升级（测试）":construction.balance<nextCost?permanentMode?"经营金币不足":"测试资金不足":"升级至 Lv."+(current+1)+" · "+nextCost+" G"}</button>{confirm&&permanentMode&&<p className="facility-confirm353" role="status">将从真实经营钱包扣除 {nextCost} G，升级后可用金币 {Math.round((construction.balance-nextCost)*100)/100} G。升级不可撤销，测试建设不受影响。</p>}{confirm&&!busy&&!failed&&<button onClick={()=>Q(false)}>取消升级</button>}</>}
 <p>{permanentMode?"真实经营金币支付，正式等级永久保存，解锁对应管理科技。经营优惠按实际等级生效，不增加战斗属性；旧测试等级不迁移。":"仅扣独立建设测试资金，等级永久保存在该世界的测试记录。升级解锁建筑科技研究工具，暂不增加收益或战斗属性。"}</p>{feedback&&<p role={failed?"alert":"status"}>{feedback}</p>}</div>{permanentMode&&<div className="facility-benefit354"><h2>正式经营收益</h2><p><b>当前 Lv.{current}：{benefitText(f.id,current)}</b></p>{level!==current&&<p>预览 Lv.{level}：{benefitText(f.id,level)}（未生效）</p>}{current<4&&<p>下级 Lv.{current+1}：{benefitText(f.id,current+1)}</p>}<small>{f.id==="hall"?"常规正式赛准备时锁定，结算后发放；练习、测试、加赛不发。":f.id==="honors"?"正式开季时锁定，完整赛季结束发放，不看胜负。":f.id==="healing"?"保留后勤管理，无伤病、治疗、复活加成。":"仅减免对应金币费用，不叠加、不追溯返现。"}</small>{!researchData.formalEnabled&&(f.id==="hall"||f.id==="honors")&&<p>正式赛事未开放，暂未发放。</p>}</div>}<h2>设施用途</h2><p>{f.purpose}</p><button className="facility-action333" disabled={busy||permanentMode&&f.id==="honors"&&!researchData.formalEnabled} onClick={()=>open(permanentMode?(f.id==="training"?"permanent":f.id==="honors"?"formal":f.route):f.route)}>{f.id==="healing"?"查看英雄资料（无医疗功能）":f.id==="hall"?"查看资金流水":f.id==="training"?permanentMode?"永久英雄管理":"进入12人测试选秀":f.id==="forge"?"进入锻造工坊":f.id==="academy"?"查看英雄科技树":permanentMode?"进入正式赛事与荣誉":"进入测试赛事与荣誉"}</button>
  {["training","academy","forge"].includes(f.id)&&<button className="facility-action333" disabled={busy} onClick={()=>open("permanent")}>{f.id==="training"?"正式英雄培养与签约":f.id==="academy"?"正式英雄天赋管理":"从永久仓库配置装备"}</button>}
  {(f.id==="training"||f.id==="academy")&&<FacilityXP growth={(researchData as any).permanent?.growth} open={()=>open("permanent")}/>}
  {f.id==="honors"&&<button className="facility-action333" onClick={()=>open("identity")}>进入荣誉陈列与俱乐部外观</button>}
  <FacilityResearch id={f.id} current={construction?.levels[f.id]} data={researchData} permanent={permanentMode}/>
  <div className="facility-scenario333"><h2>升级预算推演</h2><p>已确认逐级建设价格：50 / 100 / 200 G。以下为自定义预算推演（不覆盖正式收益规则），不影响任何资产。</p><label>从 Lv.1 到 Lv.{level} 的预估总费用（G）<input aria-label="预估总费用" inputMode="decimal" value={cost} onChange={e=>C(e.target.value)} placeholder="尚未确定"/></label><label>假设每场净收益（G）<input aria-label="假设每场净收益" inputMode="decimal" value={income} onChange={e=>I(e.target.value)} placeholder="尚未确定"/></label>
   {invalid&&<p role="alert">请填非负金额，最多两位小数。</p>}
   <dl><div><dt>当前可用经营资金</dt><dd>{gold(available)}</dd></div><div><dt>10场假设收益</dt><dd>{incomeN===null?"待填写":gold(incomeN*10)}</dd></div><div><dt>扣除假设费用后净收益</dt><dd>{costN===null||incomeN===null?"待填写":gold(incomeN*10-costN)}</dd></div></dl>
   <button className="facility-action333" disabled={invalid||busy} onClick={()=>{commit({level,cost:level===1?null:costN,perMatch:level===1?null:incomeN});close()}}>{level===1?"取消此设施升级预案":"保存升级预案（仅本次页面）"}</button><small>升级预案仅在本次总部页面保留，不写入服务器。</small>
  </div></section></div>
 </div></dialog>
}
export default function ClubCampus({world,api,exit,open}:Props){
 const [data,D]=useState<any>(null),[error,E]=useState(""),[loading,B]=useState(true),[selected,S]=useState<FacilityId|null>(null),[plan,P]=useState<Plan>({}),[mode,M]=useState<"permanent"|"test">("permanent");
 const seq=useRef(0),mounted=useRef(true),inFlight=useRef(false);
 async function refresh(background=false){if(inFlight.current)return;inFlight.current=true;const ticket=++seq.current;if(!background)B(true);try{const d=await api("worlds/"+world.id+"/club-overview");if(mounted.current&&ticket===seq.current){D(d);E("")}}catch(e){if(mounted.current&&ticket===seq.current)E((e as Error).message)}finally{inFlight.current=false;if(mounted.current&&ticket===seq.current)B(false)}}
 useEffect(()=>{mounted.current=true;refresh();return()=>{mounted.current=false;seq.current++}},[world.id]);
 useEffect(()=>{if(selected)return;const check=()=>{if(!document.hidden)void refresh(true)};const t=setInterval(check,10000);window.addEventListener("focus",check);window.addEventListener("online",check);document.addEventListener("visibilitychange",check);return()=>{clearInterval(t);window.removeEventListener("focus",check);window.removeEventListener("online",check);document.removeEventListener("visibilitychange",check)}},[world.id,selected]);
 const wallet=data?.wallet,trial=data?.trial,formal=data?.formal,permanent=data?.permanent,permanentFacility:PermanentFacility|null=data?.facilityPermanent??null;
 const permanentMode=mode==="permanent"&&!!permanentFacility,testConstruction:FacilityTrial|null=data?.facilityTest??null;
 const construction:Construction|null=permanentMode?fromPermanent(permanentFacility!):testConstruction;
 async function upgrade(id:FacilityId,expected:Level,requestId:string){
  if(permanentMode){
   const next:PermanentFacility=await api("worlds/"+world.id+"/facilities",{action:"upgrade",facility:id,expectedLevel:expected,requestId,confirm:true});
   if(mounted.current){++seq.current;B(false);D((old:any)=>old?{...old,facilityPermanent:next,wallet:{...old.wallet,...next.wallet}}:old)}
   return fromPermanent(next);
  }
  const next:FacilityTrial=await api("worlds/"+world.id+"/facility-test",{action:"upgrade",facility:id,expectedLevel:expected,requestId});
  if(mounted.current){++seq.current;B(false);D((old:any)=>old?{...old,facilityTest:next}:old)}
  return next;
 }
 const planTotals=summarizePlan(plan,wallet?.available??null);
 const f=facilities.find(x=>x.id===selected);
 return <main className="economy-screen module-shell337 club-campus333"><ModuleHeader title={(data?.club??world.club)+" · 俱乐部总部"} subtitle={(data?.name??world.name)+" · 俱乐部管理"} kind="flag" slot={world.slot} identity={data?.identity??world.identity} exit={exit} back="返回大厅"/>
 <div className="campus-toolbar333"><span>{(data?.players??world.players)===2?"两家俱乐部已加入":"等待另一家俱乐部加入"}</span><span>{data?data.formalEnabled?"正式赛季可用":"正式赛季待开放":""}</span><div className="facility-mode353" role="group" aria-label="建设模式">{permanentFacility&&<><button aria-pressed={permanentMode} disabled={!!selected} onClick={()=>{M("permanent");P({})}}>永久建设</button><button aria-pressed={!permanentMode} disabled={!!selected} onClick={()=>{M("test");P({})}}>独立测试</button></>}</div><button className="club-primary" onClick={()=>open("desk")}>赛季运营日程</button><button onClick={()=>open("career")}>俱乐部数据中心</button><button onClick={()=>open("identity")}>俱乐部荣誉殿堂</button><button disabled={loading||!!selected} onClick={()=>refresh()}>刷新总览</button></div>
 {error&&<p role="alert">总览读取失败：{error}。如有记录则显示上次读取的数据，操作前以服务器最新信息为准。</p>}
 {loading&&!data&&<p role="status">读取俱乐部资产…</p>}
 <section className="campus-wallet333" aria-label="正式资产快照">{[["经营资金",gold(wallet?.balance),"coin"],["可用金币",gold(wallet?.available),"coin"],["资产冻结",gold(wallet?.frozen),"market"],["独立选秀资金",wallet?wallet.draft+" G":"—","flag"],["装备资产",wallet?wallet.items+" 件":"—","forge"],["锻造材料",wallet?wallet.fragments+" 碎片 / "+wallet.cores+" 核心":"—","charm"]].map(([label,value,icon])=><div key={label}><ClubIcon kind={icon}/><small>{label}</small><strong>{value}</strong></div>)}</section>
 <Workspace className="campus-workspace337"><div className="campus-layout333"><section className="campus-main333"><div className="campus-title333"><div><h2>{permanentMode?"永久俱乐部设施":"俱乐部设施 · 独立测试"}</h2><p>{permanentMode?"真实经营金币建设，竖向科技树按实际等级解锁。":"点击建筑查看大屏详情、升级与四级外观。"}</p></div><Crest slot={world.slot} identity={data?.identity??world.identity}/></div>
 <div className="campus-map333">{facilities.map(f=><button key={f.id} className="campus-building333" aria-label={f.name+"详情"} onClick={()=>S(f.id)}><Art id={f.id} level={construction?.levels[f.id]??1}/><div><strong>{f.name}</strong><small>{f.desc}</small><span>{"已建成 Lv."+(construction?.levels[f.id]??1)}</span>{permanentMode&&<small>{benefitText(f.id,construction?.levels[f.id]??1)}</small>}</div></button>)}</div></section>
 <aside className="campus-side333">{data&&<ClubTodos373 tasks={data.todos??[]} asOf={data.asOf} open={open}/>}
 <section className="campus-panel333 facility-test344"><h2>{permanentMode?"永久建设记录":"建设测试钱包"}</h2><div className="campus-mini333"><div><strong>{construction?.balance??"—"}</strong><small>可用 G</small></div><div><strong>{construction?.spent??"—"}</strong><small>已投入 G</small></div><div><strong>{construction?.history.length??"—"}</strong><small>升级次数</small></div></div><p>{permanentMode?"可用经营金币随购买、竞拍、交易实时变化。测试建设等级不计入。":"独立于经营、选秀及赛季测试资产。"}</p>{construction?.history.slice(0,3).map((h,i)=><div className="facility-log344" key={i}><span>{facilities.find(f=>f.id===h.facility)?.name} Lv.{h.to}</span><strong>−{h.cost} G</strong></div>)}</section>
 <section className="campus-panel333"><h2>12英雄测试赛季</h2><p>{trial?trial.phase:"—"}{trial?.exists?" · 第"+trial.number+"季":""}</p><div className="campus-mini333"><div><strong>{trial?.heroes.length??"—"}/7</strong><small>已签约英雄</small></div><div><strong>{trial?.completed??"—"}/10</strong><small>常规赛进度</small></div><div><strong>{trial?.points??"—"}</strong><small>赛季积分</small></div></div>{trial?.heroes.length>0&&<div className="campus-roster333">{trial.heroes.map((h:any)=><span key={h.id} title={roster[h.id]?.name}><img alt={roster[h.id]?.name} src={heroImage(h.id)}/><small>Lv.{h.level}</small></span>)}</div>}
 <p>累计冠军 {trial?.champions??"—"} · 共同冠军 {trial?.shared??"—"} · 已归档 {trial?.archived??"—"} 季</p><p>测试钱包：{trial?.cash==null?"未开启":trial.cash+" G"} · 选秀 {trial?.draft==null?"—":trial.draft+" G"}</p><button onClick={()=>open("season")}>进入赛事中心</button><button onClick={()=>open("recruit")}>签约及培养</button></section>
 <section className="campus-panel333"><h2>永久英雄管理</h2><p>{permanent?.phase??"待签约"} · 已签约 {permanent?.heroes.length??0}/7 人</p>{!!permanent?.heroes.length&&<div className="campus-roster333">{permanent.heroes.map((h:any)=><span key={h.id} title={roster[h.id]?.name}><img alt={roster[h.id]?.name} src={heroImage(h.id)}/><small>Lv.{h.level}</small></span>)}</div>}<p>使用正式选秀资金签约，出场积累经验后消耗经营金币培养，可从永久仓库穿戴装备。</p>{permanent?.growth?.length>0&&<p>经验达标待升级：{permanent.growth.filter((h:any)=>h.maxLevel>h.level).length} 人</p>}<button onClick={()=>open("permanent")}>管理永久英雄</button><button onClick={()=>open("trade")}>进入组合交易</button></section>
 <ReleaseAudit374 key={world.id} world={world.id} api={api}/>
 <section className="campus-panel333"><h2>正式赛事</h2><p>{data?.formalEnabled?formal?.phase??"待开启":"正式赛事未开放；测试成绩不计入永久资产。"}</p>{formal&&<p>正式阵容 {formal.heroes.length} 人 · 常规赛 {formal.completed}/10</p>}<button disabled={!data?.formalEnabled} onClick={()=>open("formal")}>进入正式赛事</button></section>
 <section className="campus-panel333"><h2>设施升级预案</h2><p>{planTotals.count} 座设施已规划 · 仅本次页面</p><dl><div><dt>已填写费用合计</dt><dd>{gold(planTotals.knownCost)}{planTotals.unknownCosts?" + 待定":""}</dd></div><div><dt>假设剩余可用金币</dt><dd>{gold(planTotals.remaining)}</dd></div><div><dt>10场假设净收益</dt><dd>{gold(planTotals.net)}</dd></div></dl>{planTotals.remaining!==null&&planTotals.remaining<0&&<p role="status">假设预算超出可用经营资金。</p>}<small>预案不扣除金币、不解锁能力、不写入存档。</small><button disabled={!planTotals.count} onClick={()=>P({})}>清空预案</button></section>
 </aside></div></Workspace>
 {f&&<PlanDialog key={f.id} f={f} entry={plan[f.id]} close={()=>S(null)} commit={entry=>P(old=>({...old,[f.id]:entry}))} open={open} available={wallet?.available??null} construction={construction} upgrade={upgrade} researchData={data??{}} permanentMode={permanentMode}/>}
 </main>
}
