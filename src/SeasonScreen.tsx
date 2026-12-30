import Opening375 from "./Opening375";
import {ReadyStatus373} from "./Operations373";
import {changeLineup373,deploymentChoice373,deploymentValid373} from "./operations373";
import CareerCenter372 from "./CareerCenter372";
import LineupAnalysis371 from "./LineupAnalysis371";
import Review367 from "./Review367";
import TacticsPlanner366 from "./TacticsPlanner366";
import {selectionIssues} from "./tactics366";
import {retrySeasonRequest} from "./battleSync356";
import {Workspace,WorkspaceTabs} from "./ModuleWorkspace";
import MatchReport from "./MatchReport";
import {ModuleHeader,Crest} from "./ClubVisual";
import React,{useEffect,useRef,useState} from "react";
import {roster} from "./hex";
import {mapDef,seasonMaps} from "./mapFeatures";
import {heroImage} from "./BattleEffects";
import {ClubHonors} from "./CareerPanel";
import RecruitScreen from "./RecruitScreen";
import BattleMap from "./BattleMap";
import {Practice} from "./Practice";
export default function SeasonScreen({world,api,exit}:{world:any;api:(path:string,body?:object)=>Promise<any>;exit:()=>void}){
 const formal=world.formalSeason===true;const path="worlds/"+world.id+(formal?"/formal-season":"/season");
 const [d,D]=useState<any>(null),[err,E]=useState(""),[busy,B]=useState(false),[page,P]=useState(world.seasonRecruit===true?"recruit":"season"),[starters,S]=useState<number[]>([]),[bench,H]=useState<number[]>([]),[positions,Q]=useState<(number|undefined)[]>([]);
 const [replay,F]=useState<any>(null),[report,R]=useState<any>(null),[selected,K]=useState(-1),[showSkill,show]=useState(false);
 const [view,V]=useState(world.seasonView==="对局复盘"?"对局复盘":"赛程与备战");
 const lock=useRef(false),seq=useRef(0),polling=useRef(false);
 const [battleScope,scope]=useState<{seasonNumber:number;fixtureId:number}|null>(null);
 async function replayAt(season:number,fixture:number,revision:number){B(true);E("");try{const data=await api(path+"/replay?season="+season+"&fixture="+fixture+"&revision="+revision);F({...data,season,fixture});K(-1);P("replay")}catch(e){E((e as Error).message)}finally{B(false)}}
 async function refresh(){if(lock.current||polling.current||document.hidden)return;polling.current=true;const n=++seq.current;try{const x=await api(path);if(n===seq.current)D(x)}catch(e){if(n===seq.current)E((e as Error).message)}finally{polling.current=false}}
 useEffect(()=>{if(page!=="season")return;refresh();const t=setInterval(refresh,2500);window.addEventListener("online",refresh);window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);return()=>{seq.current++;clearInterval(t);window.removeEventListener("online",refresh);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh)}},[page,path]);
 useEffect(()=>{S([]);H([]);Q([])},[d?.current?.fixture,d?.number]);
 async function act(action:string,body:object={}){if(lock.current)return false;lock.current=true;seq.current++;B(true);E("");try{D(await retrySeasonRequest(api,path,{action,version:d.version,requestId:crypto.randomUUID(),...body}));return true}catch(e){E((e as Error).message);return false}finally{lock.current=false;B(false)}}
 if(page==="report")return <main className="economy-screen module-shell337"><header className="recruit-header"><h1>赛后报告 · 第{report.season}季 · 第{report.fixture}场</h1><button onClick={()=>P("season")}>返回赛事中心</button></header>{err&&<p role="alert">{err}</p>}<Workspace><MatchReport onReplay={n=>replayAt(report.season,report.fixture,n)} report={report.data} xpAwards={report.xpAwards} facilityRewards={report.facilityRewards}/></Workspace></main>;
 if(page==="recruit")return <RecruitScreen world={{...world,seasonRecruit:true}} api={api} exit={()=>P("season")}/>;
 if(page==="replay"&&replay)return <main className="economy-screen module-shell337"><header className="recruit-header"><h1>第{replay.season}季 · 第{replay.fixture}场录像</h1><button onClick={()=>P("season")}>返回赛事中心</button></header>{err&&<p role="alert">{err}</p>}<article><p>操作 {replay.revision}/{replay.maxRevision} · 第{replay.battle.round}轮 · {replay.command} · {replay.battle.score.join(" : ")}</p><button disabled={busy||replay.revision===0} onClick={()=>replayAt(replay.season,replay.fixture,replay.revision-1)}>上一步</button><button disabled={busy||replay.revision===replay.maxRevision} onClick={()=>replayAt(replay.season,replay.fixture,replay.revision+1)}>下一步</button></article><div className="module-replay337"><BattleMap s={replay.battle} focus={selected} pick={K} busy={true} showSkill={showSkill} setShowSkill={show}/></div></main>;
 if(page==="battle")return <Practice world={{...world,seasonBattle:true,...battleScope}} api={api} exit={()=>P("season")}/>;
 const p=d?.current,f=d?.fixtures.find((x:any)=>x.result===undefined),format=f?.format??3,club=(i:number)=>d?.clubs[i]?.name??"等待好友";
 const shownStarters:number[]=p?.lineup?.starters??starters,shownBench:number[]=p?.lineup?.bench??bench;
 const choose=(id:number,where:"starter"|"bench")=>{if(p?.lineup||busy)return;const next=changeLineup373(starters,bench,id,where,format);S(next.starters);H(next.bench);};
 return <main className="economy-screen module-shell337 recruit-screen club-season"><ModuleHeader title={world.name+" · 第 "+(d?.number??1)+" 赛季"} subtitle={(formal?"正式候选":"独立测试")+" · 赛事中心"} kind="trophy" slot={world.slot} identity={d?.clubs?.[d.side]?.identity??world.identity} exit={exit}/>

 <article className="module-context337"><b>{formal?"正式赛事 · 验收候选":"12英雄独立赛季测试"}</b><p>{formal?"双方确认后使用真实资产。断线可恢复，不自动判负。":"采用正式赛制，测试资金、材料、履历和录像与正式资产完全隔离。暂无自动判平时限。"}</p><button onClick={()=>P("recruit")}>12人选秀及培养</button></article>
 {err&&<p role="alert">{err} <button onClick={refresh}>刷新</button></p>}
 {!d?<p>{err?"赛事暂未开放或读取失败":"读取赛事数据…"}</p>:<>
 <section className="recruit-wallets club-scoreboard">{[0,1].map(i=><article key={i}><Crest slot={i+1} identity={d.clubs[i]?.identity}/><small>{club(i)} {i===d.side?"· 我的俱乐部":""}</small><h2>{d.points[i]} 积分</h2><p>{d.wins[i]} 胜场</p></article>)}<article><small>{formal?"我的正式资产":"我的测试资产"}</small><h2>{d.cash??"—"} G</h2><p>{d.fragments} 碎片 · {d.cores} 核心</p></article></section>
 <WorkspaceTabs items={["赛程与备战","战术配置","阵容分析","数据中心","对局复盘","俱乐部荣誉","历史赛季","奖励流水"]} active={view} select={V} label="赛事导航"/>
 <Workspace view={view}><div hidden={view!=="赛程与备战"} className="module-page337">
 {!d.fixtures.length||d.champion!==null?<article><ReadyStatus373 data={d} busy={busy} refresh={refresh}/><h2>{d.champion===null?"赛季开幕":d.champion===0?"赛季并列冠军":club(d.champion-1)+" 夺冠"}</h2><p>{d.eligible?"双方确认后公布随机赛程。":"先完成12名唯一英雄签约，每队5–7名。"}</p>{formal?<Opening375 key={d.number+":"+d.champion} world={world.id} data={d} api={api} act={act} busy={busy}/>:<button disabled={busy||!d.eligible||d.openReady[d.side]} onClick={()=>act("openSeason")}>{d.openReady[d.side]?"等待对方确认":"确认开启"+(d.champion===null?"赛季":"下一赛季")}</button>}</article>:null}
 {f&&!p&&<article><h2>下一场 · {f.format}V{f.format}{f.extra?" 加赛":""}</h2><button disabled={busy} onClick={()=>act("prepare")}>进入赛前准备</button></article>}
 {p&&f&&<article><ReadyStatus373 data={d} busy={busy} refresh={refresh}/><h2>第 {f.id} 场 · {format}V{format} {f.extra?"加赛":""}</h2>
 {p.phase==="ban"&&<><h3>秘密禁图</h3><p>对手 {p.banReady[1-d.side]?"已锁定":"选择中"}</p>{seasonMaps[format as 1|3|5].map(id=><button key={id} disabled={busy||!!p.ban} onClick={()=>act("ban",{mapId:id})}>{mapDef(id).name}{p.ban===id?"（已禁）":""}</button>)}</>}
 {p.phase==="lineup"&&<><h3>{mapDef(p.mapId).name} · 秘密阵容</h3><button disabled={busy||!!p.lineup} onClick={()=>V("战术配置")}>载入 / 编辑战术方案</button><p>首发 {shownStarters.length}/{format} · 替补 {shownBench.length}/{format===1?0:2} · 对手 {p.lineupReady[1-d.side]?"已锁定":"选择中"}</p><div className="recruit-grid">{d.owned.map((h:any)=><article key={h.id} className="recruit-card" data-selection={shownStarters.includes(h.id)?"starter":shownBench.includes(h.id)?"bench":"none"}><img src={heroImage(h.id)} alt=""/><h3>{roster[h.id].name}</h3><p>Lv.{h.build.level}</p>{(shownStarters.includes(h.id)||shownBench.includes(h.id))&&<p className="selection373">{shownStarters.includes(h.id)?"首发":"替补"}{p.lineup?" · 已锁定":""}</p>}<button disabled={!!p.lineup||busy||!shownStarters.includes(h.id)&&shownStarters.length>=format} onClick={()=>choose(h.id,"starter")}>{shownStarters.includes(h.id)?"取消首发":"首发"}</button>{format!==1&&<button disabled={!!p.lineup||busy||!shownBench.includes(h.id)&&shownBench.length>=2} onClick={()=>choose(h.id,"bench")}>{shownBench.includes(h.id)?"取消替补":"替补"}</button>}</article>)}</div><button disabled={busy||!!p.lineup||starters.length!==format} onClick={()=>act("lineup",{starters,bench})}>{p.lineup?"等待对方":"锁定阵容"}</button></>}
 {p.phase==="deploy"&&<><h3>双方阵容公开 · 秘密部署</h3><button onClick={()=>V("阵容分析")}>查看双方阵容分析</button>{p.revealed.map((l:any,i:number)=><p key={i}>{club(i)}：{l.starters.map((id:number)=>roster[id].name).join("、")}</p>)}{p.lineup.starters.map((id:number,i:number)=><label key={id}>{roster[id].name} <select disabled={!!p.deploy||busy} value={p.deploy?.[i]??positions[i]??""} onChange={e=>Q(v=>deploymentChoice373(v,i,e.target.value,p.mapId,d.side,format))}><option value="">选择出生格</option>{mapDef(p.mapId).tiles.flatMap((t,k)=>t.ap&&t.spawn===(d.side===0?"blue":"red")?[<option key={k} value={k} disabled={positions.includes(k)&&positions[i]!==k}>({t.q}, {t.r})</option>]:[])}</select></label>)}<button disabled={busy||!!p.deploy||!deploymentValid373(positions,p.mapId,d.side,format)} onClick={()=>act("deploy",{positions})}>{p.deploy?"等待对方":"确认部署"}</button></>}
 {p.phase==="battle"&&<button onClick={()=>{scope({seasonNumber:d.number,fixtureId:p.fixture});P("battle")}}>进入全屏真人战场</button>}</article>}
 <article className="club-fixtures"><h2>赛程 · {d.fixtures.filter((x:any)=>x.result!==undefined&&!x.extra).length}/10</h2>{!d.fixtures.length?<p>开季后公布赛程。</p>:<div className="season-fixtures">{d.fixtures.map((x:any)=><div key={x.id} className="season-fixture"><b>{x.extra?"加赛":String(x.id).padStart(2,"0")}</b><span>{x.format}V{x.format}</span><span>{x.result===undefined?(x.id===f?.id?"待进行":"未开始"):x.result===0?"平局":club(x.result-1)+" 胜"}</span><small>{x.score?.join(" : ")??"—"}{x.result!==undefined&&<><button disabled={busy} onClick={()=>replayAt(d.number,x.id,0)}>录像</button><button onClick={()=>{R({season:d.number,fixture:x.id,data:x.report,xpAwards:x.xpAwards,facilityRewards:x.facilityRewards});P("report")}}>统计</button></>}</small></div>)}</div>}</article>
 </div>{view==="战术配置"&&<TacticsPlanner366 key={path+":"+d.number+":"+(p?.fixture??0)} world={world} api={api} initial={{format,starters:[...shownStarters],bench:[...shownBench]}} applyFormat={format} applyBusy={busy||!!p?.lineup} onApply={p?.phase==="lineup"&&!p.lineup?draft=>{const problems=selectionIssues(draft,d.owned);if(draft.format!==format||problems.length){E(problems.join("；")||"本场赛制已变化");return}S([...draft.starters]);H([...draft.bench]);V("赛程与备战");}:undefined}/>}{view==="阵容分析"&&<LineupAnalysis371 draft={{format,starters,bench}} own={d.owned} preparation={p} side={d.side}/>} {view==="数据中心"&&<CareerCenter372 world={world} api={api} mode={formal?"permanent":"trial"} fixed/>}{view==="对局复盘"&&<Review367 current={{number:d.number,fixtures:d.fixtures}} archive={d.archive} side={d.side} onReport={(season,f)=>{R({season,fixture:f.id,data:f.report,xpAwards:f.xpAwards,facilityRewards:f.facilityRewards});P("report")}}/>}{<div hidden={view!=="俱乐部荣誉"} className="module-page337"><ClubHonors data={d}/></div>}
 <div hidden={view!=="历史赛季"} className="module-page337">
 <article><h2>历史赛季</h2>{d.archive.length?d.archive.map((x:any)=><p key={x.number}>第{x.number}季 · {x.points.join(" : ")} · {x.champion===0?"并列冠军":club(x.champion-1)+" 冠军"} {x.fixtures.map((f:any)=><React.Fragment key={f.id}><button disabled={busy} onClick={()=>replayAt(x.number,f.id,0)}>第{f.id}场</button><button onClick={()=>{R({season:x.number,fixture:f.id,data:f.report,xpAwards:f.xpAwards,facilityRewards:f.facilityRewards});P("report")}}>统计</button></React.Fragment>)}</p>):<p>暂无归档。</p>}</article>
 </div><div hidden={view!=="奖励流水"} className="module-page337"><article><h2>奖励流水</h2>{d.ledger.slice(-20).reverse().map((x:any,i:number)=><p key={i}>第{x.season??d.number}季 · 第{x.fixture}场 · {x.reason} +{x.amount} G</p>)}</article></div></Workspace>
 </>}
 </main>;
}
