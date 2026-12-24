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
import {attributes,cap,spent,growthCosts,branchNodes,validBuild,type HeroBuild} from "./growth";
const name=(id:number)=>roster[id]?.name??"英雄 "+id;
const coin=(n:number)=>n+" G";
const attrNames=["生命","物攻","法攻","物防","法防"];
export default function RecruitScreen({world,api,exit}:{world:any;api:(p:string,d?:object)=>Promise<any>;exit:()=>void}){
 const trial12=world.seasonRecruit===true,formal=world.formalSeason===true;
 const path="worlds/"+world.id+(trial12?(formal?"/formal-season/recruit":"/season/recruit"):"/recruitment");
 const [data,D]=useState<any>(null),[error,E]=useState(""),[busy,B]=useState(false),[bid,Q]=useState(""),[editing,T]=useState<{id:number;build:HeroBuild;version:number}|null>(null),[gear,G]=useState<any>(null),[career,K]=useState<number|null>(null);
 const [detail,H]=useState<number|null>(null);
 const [view,V]=useState("");
 const [ownership,O]=useState<"all"|"mine"|"other">("all");
 const lock=useRef(false),seq=useRef(0);
 async function refresh(){if(lock.current)return;const n=++seq.current;try{const d=await api(path);if(n===seq.current)D(d)}catch(e){if(n===seq.current)E((e as Error).message)}}
 useEffect(()=>{refresh();const t=setInterval(refresh,5000);return()=>clearInterval(t)},[path]);
 async function act(body:object,version?:number){if(lock.current)return;lock.current=true;seq.current++;B(true);E("");try{D(await api(path,{requestId:crypto.randomUUID(),version:version??data?.state?.version,...body}));return true}catch(e){E((e as Error).message);return false}finally{lock.current=false;B(false);}}
 const s=data?.state,side=data?.side,a=s?.auction;
 const club=(i:number)=>data?.clubs[i]?.name??("俱乐部 "+(i+1));
 const pages=s?.phase==="draft"?["竞拍大厅","已签约阵容","签约记录"]:trial12&&s?.phase==="management"?["已签约阵容","转会市场","签约记录"]:["已签约阵容","签约记录"];
 const active=pages.includes(view)?view:pages[0];
 const playerReady=data?.ready[side];
 const date=(v:number)=>new Date(v).toLocaleString("zh-CN");
 const own=s?.signed.filter((h:any)=>h.owner===side)??[];
 const available=s?.pool.filter((id:number)=>s.attempts[id]===Math.min(...s.pool.map((i:number)=>s.attempts[i])))??[];
 const changeBuild=(fn:(b:HeroBuild)=>HeroBuild)=>T(prev=>prev?{...prev,build:fn(prev.build)}:null);
 const heroCard=(id:number,extra:React.ReactNode,owner?:number)=><article className="recruit-card" key={id} data-owner={owner===undefined?"unsigned":owner===side?"mine":"other"}><div className="club-hero-stage"><img src={heroImage(id)} alt=""/>{owner!==undefined&&<Crest slot={owner+1}/>}</div><h3>{name(id)}</h3><button onClick={()=>H(id)}>英雄详情</button>{extra}</article>;
 return <main className="economy-screen module-shell337 recruit-screen club-recruit"><ModuleHeader title={world.name+" · 英雄选秀"} subtitle={(formal?"正式候选":trial12?"12英雄测试":"8英雄测试")+" · 招募中心"} kind="market" slot={world.slot} exit={exit}/>

 <article className="module-context337"><b>{formal?"正式赛季":"独立测试赛季"} · {trial12?"12名英雄 · 每队5–7人":"8名英雄 · 每队3–5人"}</b><p>{formal?"此入口使用真实钱包、装备和永久英雄。双方明确确认后开启。":"本页金币、签约和成长均为隔离测试数据，不会改变正式钱包或装备仓库，也不计正式比赛场次。"}</p></article>
 {error&&<p role="alert">{error} <button onClick={()=>{E("");refresh()}}>刷新状态</button></p>}
 {!data?<p>读取招募状态…</p>:!s?<Workspace><article><h2>双方确认开启{formal?"正式选秀":"测试"}</h2>{data.clubs.map((c:any,i:number)=><p key={c.id}>{c.name} · {data.ready[i]?"已确认":"等待确认"}</p>)}<button disabled={busy||playerReady||data.clubs.length!==2} onClick={()=>act({action:"joinTrial",confirm:true})}>{playerReady?"等待对方确认":formal?"确认使用正式资产":"确认开启独立测试"}</button><p>双方确认后随机首位提名者。当前使用24小时异步出价。</p></article></Workspace>:<>
 <section className="recruit-wallets">{[0,1].map(i=><article key={i}><small>{club(i)} {i===side?"· 我的俱乐部":""}</small><h2>{coin(s.draft[i])}</h2><span>选秀余额 · 已签 {s.signed.filter((h:any)=>h.owner===i).length}/{s.max}</span></article>)}<article><small>{formal?"我的经营资金":"我的测试经营资金"}</small><h2>{coin(s.cash)}</h2><span>{formal?"与装备仓库共用":"不与正式资金通用"}</span></article></section>
 <WorkspaceTabs items={pages} active={active} select={V} label="招募导航"/>
 <Workspace view={active}><div hidden={active!=="竞拍大厅"} className="module-page337">
 {s.phase==="draft"?<><article className="recruit-auction">{a?<><img src={heroImage(a.hero)} alt=""/><div><small>公开竞拍 · 第 {s.attempts[a.hero]+1} 次</small><h2>{name(a.hero)}</h2><p>当前价 {a.high?coin(a.high):"尚未出价"} · {a.leader===null?"暂无领先者":club(a.leader)+" 领先"}</p><p>截止 {date(a.deadline)} · 放弃后不可回拍本轮</p><input aria-label="出价" type="number" min={a.high?a.high+5:30} step="1" placeholder={String(a.high?a.high+5:30)} value={bid} onChange={e=>Q(e.target.value)}/><button disabled={busy||a.passed.includes(side)||a.leader===side} onClick={()=>act({action:"bid",hero:a.hero,amount:Number(bid|| (a.high?a.high+5:30))}).then(ok=>{if(ok)Q("")})}>出价</button><button disabled={busy||a.passed.includes(side)||a.leader===side} onClick={()=>act({action:"pass",hero:a.hero})}>放弃本轮</button></div></>:<div><h2>{club(s.nominee)} 提名英雄</h2><p>截止 {date(s.deadline)} · 选择下方英雄发起竞拍</p><button disabled={busy||s.nominee!==side} onClick={()=>act({action:"skip"})}>跳过提名</button></div>}</article>
 <h2 id="club-draft">待签约英雄</h2><div className="recruit-grid">{s.pool.map((id:number)=>heroCard(id,<><p>{s.attempts[id]?"重拍候选":"首轮候选"}</p><button disabled={busy||!!a||s.nominee!==side||!available.includes(id)} onClick={()=>act({action:"nominate",hero:id})}>提名</button></>))}</div></>:null}
 </div><div hidden={active!=="已签约阵容"} className="module-page337">
 {s.phase!=="draft"&&<article className="recruit-status337"><h2>{formal?"正式":"测试"}选秀已完成</h2><p>可培养英雄、配置{formal?"仓库":"模拟"}装备。正式转会须英雄本人完成3场正式比赛，当前练习战不计入。</p></article>}
 <div className="club-section-heading"><h2 id="club-roster">已签约阵容</h2><div className="club-filter">{([["all","全部"],["mine","本队"],["other","对方"]] as const).map(([k,v])=><button key={k} aria-pressed={ownership===k} onClick={()=>O(k)}>{v}</button>)}</div></div><div className="recruit-grid">{s.signed.filter((h:any)=>ownership==="all"||(ownership==="mine"?h.owner===side:h.owner!==side)).map((h:any)=>heroCard(h.id,<><p>{club(h.owner)} · {coin(h.price)}</p><p>Lv.{h.build?.level??h.level} · 保护期 {Math.min(3,h.played)}/3</p>{trial12&&<button onClick={()=>K(h.id)}>生涯履历</button>}{h.owner===side&&s.phase==="management"&&!data.locked&&<><button disabled={busy||lockedByOffer(s,h.id)} onClick={()=>{const {equipment,...build}=h.build;T({id:h.id,build:structuredClone(build),version:s.version})}}>成长与天赋</button><button disabled={busy||lockedByOffer(s,h.id)} onClick={()=>G({...h,version:s.version})}>{formal?"仓库配装":"模拟配装"}</button></>}</>,h.owner))}</div>
 </div><div hidden={active!=="转会市场"} className="module-page337">
 {trial12&&s.phase==="management"&&<TransferPanel data={data} act={act} busy={busy}/>}
 </div><div hidden={active!=="签约记录"} className="module-page337">
 <article id="club-sign-log"><h2>签约记录</h2>{s.log.length?s.log.slice().reverse().slice(0,30).map((l:string,i:number)=><p key={i}>{l.replace(/#(\d+)/g,(_,id)=>name(Number(id)))}</p>):<p>暂无签约记录</p>}</article></div></Workspace></>}
 {detail!==null&&(()=>{const h=s?.signed.find((x:any)=>x.id===detail),editable=h&&h.owner===side&&s.phase==="management"&&!data.locked&&!busy&&!lockedByOffer(s,h.id);return <HeroDetail id={detail} close={()=>H(null)} context={{build:h?.owner===side?h.build:undefined,level:h?.build?.level??h?.level,owner:h?.owner,ownerName:h?club(h.owner):undefined,formal,data,onTrain:editable?()=>{H(null);const {equipment,...build}=h.build;T({id:h.id,build:structuredClone(build),version:s.version})}:undefined,onGear:editable?()=>{H(null);G({...h,version:s.version})}:undefined}}/>})()}
 {career!==null&&<HeroCareer hero={career} data={data} close={()=>K(null)}/>}
 {editing&&<div className="growth-backdrop"><section className="growth-modal" role="dialog" aria-modal="true"><header><img src={heroImage(editing.id)} alt=""/><div><h2>{name(editing.id)} · 成长</h2><small>{formal?"正式培养 · 扣除经营资金":"测试培养 · 真实资金不受影响"}</small></div><button onClick={()=>T(null)}>×</button></header><label>等级 <select value={editing.build.level} onChange={e=>{const level=Number(e.target.value);changeBuild(b=>({...b,level,route:level<4?null:b.route}))}}>{Array.from({length:9-(own.find((h:any)=>h.id===editing.id)?.build.level??1)},(_,i)=>i+(own.find((h:any)=>h.id===editing.id)?.build.level??1)).map(l=><option key={l} value={l}>Lv.{l}（累计 {growthCosts[l-1]}G）</option>)}</select></label>
 <HeroTree id={editing.id} progress={editing.build} onRoute={route=>changeBuild(b=>({...b,route}))}/>
 <p>已分配 {spent(editing.build)} / {editing.build.level-1} 属性点</p>{(["points",...(editing.id===1?["wolf"]:[])] as ("points"|"wolf")[]).map(key=><div key={key}><h3>{key==="wolf"?"狼伙伴":"英雄"}</h3>{attributes.map((k,i)=><label key={k}>{attrNames[i]} <input type="number" min="0" max={cap(key==="wolf"?8:editing.id,k)} value={editing.build[key]?.[k]??0} onChange={e=>{const val=Number(e.target.value);changeBuild(b=>({...b,[key]:{...b[key], [k]:val}}))}}/></label>)}</div>)}<p>若减少属性分配则洗点30G，已选路线更换50G；升级扣等级差额。</p><button disabled={busy||!validBuild(editing.id,editing.build)} onClick={async()=>{if(await act({action:"train",hero:editing.id,build:editing.build},editing.version))T(null)}}>确认培养</button><button onClick={()=>T(null)}>取消</button></section></div>}
 {gear&&formal&&<FormalGear world={world} hero={gear.id} api={api} close={()=>G(null)} save={async slots=>{if(await act({action:"equip",hero:gear.id,slots},gear.version))G(null)}}/>}
 {gear&&!formal&&<GearEditor id={gear.id} build={gear.build} close={()=>G(null)} save={b=>act({action:"equip",hero:gear.id,loadout:b.equipment},gear.version)}/>}
 </main>;
}
