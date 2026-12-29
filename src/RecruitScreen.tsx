import CareerCenter372 from "./CareerCenter372";
import TacticsPlanner366 from "./TacticsPlanner366";
import {retrySeasonRequest} from "./battleSync356";
import {trainingQuote,noBenefits} from "./facilityBenefits354";
import {ExperienceBar,ExperienceRules} from "./Experience352";
import {experienceProgress,xpRequired,canUpgradeXP} from "./experience352";
import {Workspace,WorkspaceTabs} from "./ModuleWorkspace";
import {HeroDetail} from "./HeroGallery";
import HeroTree from "./HeroTree";
import {ModuleHeader,Crest} from "./ClubVisual";
import React,{useEffect,useRef,useState} from "react";
import {roster} from "./hex";
import {heroImage} from "./BattleEffects";
import TransferPanel from "./TransferPanel";
import {HeroCareer} from "./CareerPanel";
import {lockedByOffer} from "./trade";
import FormalGear from "./FormalGear";
import GearEditor from "./GearEditor";
import {gearSummary, type Loadout} from "./equipment";
import "./permanent348.css";
import {attributes,cap,spent,growthCosts,trainingCost,validBuild,type HeroBuild} from "./growth";
const name=(id:number)=>roster[id]?.name??"英雄 "+id;
const coin=(n:number)=>n+" G";
const attrNames=["生命","物攻","法攻","物防","法防"];
export default function RecruitScreen({world,api,exit,openTrade,openWarehouse}:{world:any;api:(p:string,d?:object)=>Promise<any>;exit:()=>void;openTrade?:(from:"已签约阵容"|"转会市场")=>void;openWarehouse?:()=>void}){
 const trial12=world.seasonRecruit===true,formal=world.formalSeason===true;
 const path="worlds/"+world.id+(trial12?(formal?"/formal-season/recruit":"/season/recruit"):"/recruitment");
 const [data,D]=useState<any>(null),[error,E]=useState(""),[busy,B]=useState(false),[bid,Q]=useState(""),[editing,T]=useState<{id:number;build:HeroBuild;version:number}|null>(null),[gear,G]=useState<any>(null),[career,K]=useState<number|null>(null);
 const [detail,H]=useState<number|null>(null);
 const [view,V]=useState(world.recruitTab??"");
 const [ownership,O]=useState<"all"|"mine"|"other">("all");
 const lock=useRef(false),seq=useRef(0),polling=useRef(false);
 async function refresh(){if(lock.current||polling.current||document.hidden)return;polling.current=true;const n=++seq.current;try{const d=await api(path);if(n===seq.current)D(d)}catch(e){if(n===seq.current)E((e as Error).message)}finally{polling.current=false}}
 useEffect(()=>{refresh();const t=setInterval(refresh,5000);window.addEventListener("online",refresh);window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);return()=>{seq.current++;clearInterval(t);window.removeEventListener("online",refresh);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh)}},[path]);
 async function act(body:object,version?:number){if(lock.current)return;lock.current=true;seq.current++;B(true);E("");try{D(await retrySeasonRequest(api,path,{requestId:crypto.randomUUID(),version:version??data?.state?.version,...body}));return true}catch(e){E((e as Error).message);return false}finally{lock.current=false;B(false);}}
 const s=data?.state,side=data?.side,a=s?.auction;
 const club=(i:number)=>data?.clubs[i]?.name??("俱乐部 "+(i+1));
 const pages=s?.phase==="draft"?["竞拍大厅","已签约阵容","签约记录"]:trial12&&s?.phase==="management"?["已签约阵容","战术配置","数据中心","转会市场","签约记录"]:["已签约阵容","签约记录"];
 const active=pages.includes(view)?view:pages[0];
 const playerReady=data?.ready[side];
 const date=(v:number)=>new Date(v).toLocaleString("zh-CN");
 const own=s?.signed.filter((h:any)=>h.owner===side)??[];
 const editingHero=editing?own.find((h:any)=>h.id===editing.id):undefined;
 const oldBuild=editingHero?.build as HeroBuild|undefined;
 const xp=editingHero&&formal?experienceProgress(editingHero):null;
 const xpAllowed=!formal||!!editingHero&&!!editing&&canUpgradeXP(editingHero,editing.build.level);
 const fee=editing&&oldBuild?trainingQuote(oldBuild,editing.build,formal?data?.facilityBenefits??noBenefits:noBenefits):null;
 const availableCash=data?.availableCash??s?.cash??0;
 const available=s?.pool.filter((id:number)=>s.attempts[id]===Math.min(...s.pool.map((i:number)=>s.attempts[i])))??[];
 const changeBuild=(fn:(b:HeroBuild)=>HeroBuild)=>T(prev=>prev?{...prev,build:fn(prev.build)}:null);
 const heroCard=(id:number,extra:React.ReactNode,owner?:number)=><article className="recruit-card" key={id} data-owner={owner===undefined?"unsigned":owner===side?"mine":"other"}><div className="club-hero-stage"><img src={heroImage(id)} alt=""/>{owner!==undefined&&<Crest slot={owner+1}/>}</div><h3>{name(id)}</h3><small>基础 {roster[id].ap} AP</small><button onClick={()=>H(id)}>英雄详情</button>{extra}</article>;
 return <main className="economy-screen module-shell337 recruit-screen club-recruit"><ModuleHeader title={world.name+(formal?" · 永久英雄管理":" · 英雄选秀")} subtitle={(formal?"永久资产":trial12?"12英雄测试":"8英雄测试")+" · 招募中心"} kind="market" slot={world.slot} identity={world.identity} exit={exit} back={world.returnCampus?"返回总部":"返回俱乐部"}/>

 <article className="module-context337"><b>{formal?"永久俱乐部管理":"独立测试赛季"} · {trial12?"12名英雄 · 每队5–7人":"8名英雄 · 每队3–5人"}</b><p>{formal?"此入口使用正式游戏金币、永久装备和英雄存档，双方确认后开启独立于测试的永久选秀。正式比赛仍按赛事开关控制。":"本页金币、签约和成长均为隔离测试数据，不会改变正式钱包或装备仓库，也不计正式比赛场次。"}</p></article>
 {error&&<p role="alert">{error} <button onClick={()=>{E("");refresh()}}>刷新状态</button></p>}
 {!data?<p>读取招募状态…</p>:!s?<Workspace><article><h2>双方确认开启{formal?"正式选秀":"测试"}</h2>{data.clubs.map((c:any,i:number)=><p key={c.id}>{c.name} · {data.ready[i]?"已确认":"等待确认"}</p>)}<button disabled={busy||playerReady||data.clubs.length!==2} onClick={()=>act({action:"joinTrial",confirm:true})}>{playerReady?"等待对方确认":formal?"确认开启永久英雄选秀":"确认开启独立测试"}</button><p>双方确认后随机首位提名者。当前使用24小时异步出价。永久签约消耗正式选秀资金，测试签约不会自动转入。</p></article></Workspace>:<>
 <section className="recruit-wallets">{[0,1].map(i=><article key={i}><small>{club(i)} {i===side?"· 我的俱乐部":""}</small><h2>{coin(s.draft[i])}</h2><span>选秀余额 · 已签 {s.signed.filter((h:any)=>h.owner===i).length}/{s.max}</span></article>)}<article><small>{formal?"我的经营资金":"我的测试经营资金"}</small><h2>{coin(s.cash)}</h2><span>{formal?"可用 "+coin(Math.round(availableCash*100)/100)+"（已扣冻结）":"不与正式资金通用"}</span></article></section>
 <WorkspaceTabs items={pages} active={active} select={V} label="招募导航"/>
 <Workspace view={active}>{active==="数据中心"&&<CareerCenter372 world={world} api={api} mode={formal?"permanent":"trial"} fixed/>}<div hidden={active!=="竞拍大厅"} className="module-page337">
 {s.phase==="draft"?<><article className="recruit-auction">{a?<><img src={heroImage(a.hero)} alt=""/><div><small>公开竞拍 · 第 {s.attempts[a.hero]+1} 次</small><h2>{name(a.hero)}</h2><p>当前价 {a.high?coin(a.high):"尚未出价"} · {a.leader===null?"暂无领先者":club(a.leader)+" 领先"}</p><p>截止 {date(a.deadline)} · 放弃后不可回拍本轮</p><input aria-label="出价" type="number" min={a.high?a.high+5:30} step="1" placeholder={String(a.high?a.high+5:30)} value={bid} onChange={e=>Q(e.target.value)}/><button disabled={busy||a.passed.includes(side)||a.leader===side} onClick={()=>act({action:"bid",hero:a.hero,amount:Number(bid|| (a.high?a.high+5:30))}).then(ok=>{if(ok)Q("")})}>出价</button><button disabled={busy||a.passed.includes(side)||a.leader===side} onClick={()=>act({action:"pass",hero:a.hero})}>放弃本轮</button></div></>:<div><h2>{club(s.nominee)} 提名英雄</h2><p>截止 {date(s.deadline)} · 选择下方英雄发起竞拍</p><button disabled={busy||s.nominee!==side} onClick={()=>act({action:"skip"})}>跳过提名</button></div>}</article>
 <h2 id="club-draft">待签约英雄</h2><div className="recruit-grid">{s.pool.map((id:number)=>heroCard(id,<><p>{s.attempts[id]?"重拍候选":"首轮候选"}</p><button disabled={busy||!!a||s.nominee!==side||!available.includes(id)} onClick={()=>act({action:"nominate",hero:id})}>提名</button></>))}</div></>:null}
 </div><div hidden={active!=="已签约阵容"} className="module-page337">{formal&&openWarehouse&&<article className="module-context337"><b>永久英雄与装备</b><p>先查看真实仓库，再返回此处选择英雄穿戴。升级、穿戴及交易仍需你确认。</p><button onClick={openWarehouse}>查看永久装备仓库</button>{openTrade&&<button onClick={()=>openTrade("已签约阵容")}>前往组合交易</button>}</article>}
 {s.phase!=="draft"&&<article className="recruit-status337"><h2>{formal?"正式":"测试"}选秀已完成</h2><p>可培养英雄、配置{formal?"仓库":"模拟"}装备。正式转会须英雄本人完成3场正式比赛，当前练习战不计入。{formal&&" 正式比赛实际出场积累经验，再支付金币升级。"}</p></article>}
 <div className="club-section-heading"><h2 id="club-roster">已签约阵容</h2><div className="club-filter">{([["all","全部"],["mine","本队"],["other","对方"]] as const).map(([k,v])=><button key={k} aria-pressed={ownership===k} onClick={()=>O(k)}>{v}</button>)}</div></div><div className="recruit-grid">{s.signed.filter((h:any)=>ownership==="all"||(ownership==="mine"?h.owner===side:h.owner!==side)).map((h:any)=>heroCard(h.id,<><p>{club(h.owner)} · {coin(h.price)}</p><p>Lv.{h.build?.level??h.level} · 保护期 {Math.min(3,h.played)}/3</p>{formal&&h.owner===side&&h.build&&<ExperienceBar progress={experienceProgress(h)} compact/>}{formal&&h.owner===side&&h.build&&<p>装备 {Object.keys(h.build.equipment?.items??{}).length}/6 · 评分 {gearSummary(h.id,h.build.equipment).score}/100</p>}{trial12&&<button onClick={()=>K(h.id)}>生涯履历</button>}{h.owner===side&&s.phase==="management"&&!data.locked&&<><button disabled={busy||(lockedByOffer(s,h.id)||data.bundleLocks?.includes(h.id))} onClick={()=>{const {equipment,...build}=h.build;T({id:h.id,build:structuredClone(build),version:s.version})}}>成长与天赋</button><button disabled={busy||(lockedByOffer(s,h.id)||data.bundleLocks?.includes(h.id))} onClick={()=>G({...h,version:s.version})}>{formal?"仓库配装":"模拟配装"}</button></>}</>,h.owner))}</div>
 </div>{active==="战术配置"&&<TacticsPlanner366 world={world} api={api}/>}<div hidden={active!=="转会市场"} className="module-page337">
 {formal&&openTrade&&<article className="module-context337"><b>组合交易 · 英雄 / 装备 / 金币</b><p>前往永久资产市场发起求购、互换及组合报价。</p><button onClick={()=>openTrade("转会市场")}>进入组合交易</button></article>}{trial12&&s.phase==="management"&&<TransferPanel data={data} act={act} busy={busy}/>}
 </div><div hidden={active!=="签约记录"} className="module-page337">
 <article id="club-sign-log"><h2>签约记录</h2>{s.log.length?s.log.slice().reverse().slice(0,30).map((l:string,i:number)=><p key={i}>{l.replace(/#(\d+)/g,(_,id)=>name(Number(id)))}</p>):<p>暂无签约记录</p>}</article></div></Workspace></>}
 {detail!==null&&(()=>{const h=s?.signed.find((x:any)=>x.id===detail),editable=h&&h.owner===side&&s.phase==="management"&&!data.locked&&!busy&&!(lockedByOffer(s,h.id)||data.bundleLocks?.includes(h.id));return <HeroDetail id={detail} close={()=>H(null)} context={{build:h?.owner===side?h.build:undefined,level:h?.build?.level??h?.level,owner:h?.owner,ownerName:h?club(h.owner):undefined,formal,data,onTrain:editable?()=>{H(null);const {equipment,...build}=h.build;T({id:h.id,build:structuredClone(build),version:s.version})}:undefined,onGear:editable?(initialSlot)=>{H(null);G({...h,version:s.version,initialSlot})}:undefined}}/>})()}
 {career!==null&&<HeroCareer hero={career} data={data} close={()=>K(null)}/>}
 {editing&&<div className="growth-backdrop"><section className="growth-modal" role="dialog" aria-modal="true"><header><img src={heroImage(editing.id)} alt=""/><div><h2>{name(editing.id)} · 成长</h2><small>{formal?"正式培养 · 经验达标后扣除经营资金":"测试培养 · 真实资金不受影响"}</small></div><button onClick={()=>T(null)}>×</button></header>{xp&&<><ExperienceBar progress={xp}/>{data.formalLocked&&<p className="xp-notice352">正式比赛暂未开放，当前不能通过练习获取永久经验。</p>}</>}<label>等级 <select aria-label="等级" value={editing.build.level} onChange={e=>{const level=Number(e.target.value);changeBuild(b=>({...b,level,route:level<4?null:b.route}))}}>{Array.from({length:9-(own.find((h:any)=>h.id===editing.id)?.build.level??1)},(_,i)=>i+(own.find((h:any)=>h.id===editing.id)?.build.level??1)).map(l=><option key={l} value={l} disabled={!!xp&&l>xp.maxLevel}>Lv.{l}（基础累计 {growthCosts[l-1]}G{xp?" · "+xpRequired(l)+" XP"+(l>xp.maxLevel?" · 经验不足":""):""}）</option>)}</select></label>{xp&&<ExperienceRules level={oldBuild?.level??1} total={xp.total}/>}
 <HeroTree id={editing.id} progress={editing.build} onRoute={route=>changeBuild(b=>({...b,route}))}/>
 <p>已分配 {spent(editing.build)} / {editing.build.level-1} 属性点</p>{(["points",...(editing.id===1?["wolf"]:[])] as ("points"|"wolf")[]).map(key=><div key={key}><h3>{key==="wolf"?"狼伙伴":"英雄"}</h3>{attributes.map((k,i)=><label key={k}>{attrNames[i]} <input type="number" min="0" max={cap(key==="wolf"?8:editing.id,k)} value={editing.build[key]?.[k]??0} onChange={e=>{const val=Number(e.target.value);changeBuild(b=>({...b,[key]:{...b[key], [k]:val}}))}}/></label>)}</div>)}{fee&&<div className="train-fee348"><div className="train-summary348"><div><small>升级差额</small><strong>{fee.upgrade} G</strong></div><div><small>属性重置</small><strong>{fee.respec} G</strong></div><div><small>路线重置</small><strong>{fee.route} G</strong></div></div>{fee.saved>0&&<p className="facility-discount354">基础费用 {fee.base} G · 建筑优惠 −{fee.saved} G</p>}<p><b>本次培养费用 {fee.total} G</b> · 当前可用 {Math.round(availableCash*100)/100} G</p><p>确认后剩余 {Math.round((availableCash-fee.total)*100)/100} G</p>{fee.total>availableCash&&<p role="alert">可用经营资金不足（拍卖与交易冻结资金不可用）</p>}{formal&&<small>确认后扣除正式游戏经营金币并永久保存；经验为累计达标条件，不会扣除。练习与测试数据不受影响。</small>}</div>}{error&&<p role="alert">{error}</p>}<button disabled={busy||!fee||fee.total>availableCash||!xpAllowed||!validBuild(editing.id,editing.build)} onClick={async()=>{if(await act({action:"train",hero:editing.id,build:editing.build},editing.version))T(null)}}>确认培养</button><button onClick={()=>T(null)}>取消</button></section></div>}
 {gear&&formal&&<FormalGear world={world} hero={gear.id} build={gear.build} initialSlot={gear.initialSlot} api={api} close={()=>G(null)} serverError={error} save={async slots=>{const ok=await act({action:"equip",hero:gear.id,slots},gear.version);if(ok)G(null);return ok}}/>}
 {gear&&!formal&&<GearEditor id={gear.id} build={gear.build} close={()=>G(null)} save={b=>act({action:"equip",hero:gear.id,loadout:b.equipment},gear.version)}/>}
 </main>;
}
