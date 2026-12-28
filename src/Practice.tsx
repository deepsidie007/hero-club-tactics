import {useBattleConnection,BattleLink} from "./useBattleConnection356";
import {EquipmentIcon} from "./EquipmentIcon346";
import HeroTree from "./HeroTree";
import MatchReport from "./MatchReport";
import {gearOf,gearActions,skillCost,isSpell,slots} from "./equipment";
import DraftScreen from "./DraftScreen";
import {botLineup} from "./draft";
import type {Lineup} from "./hex";
import {SkillIcon} from "./SkillIcon345";
import React, { useState, useEffect, useRef } from "react";
import { equipment, map } from "./catalog";
import { botStep, resume, saveKey } from "./solo";
import { roster, distance, fresh, play, view, help, cds, costs,ballCells,unitStats,unitLevel } from "./hex";
import BattleMap, {team} from "./BattleMap";
import {movementRoutes,validateMovePath,nextMoveSteps,projectedMove} from "./movement";
import {attackHint, skillHint, interactHint, tileOf, damageHint,branchHint,castCandidates,castArea,skillDamageHint} from "./battleMapMath";
import {activeBranch,branchNodes,hasNode,packTargets} from "./growth";
import {totalShield,strongestSlow} from "./status310";
import {BattleLog,heroImage} from "./BattleEffects";
import {pixelHeroByKey} from "./pixelArt325";
import {cycleTarget,shortcutBlocked} from "./battleFeedback";
import {mapDef,mapChoices,featureInfo,getFeature} from "./mapFeatures";
export function Book({initiallyOpen=false}:{initiallyOpen?:boolean}={}) {
  const [slot, set] = useState("武器");
  return (
    <details className="book" open={initiallyOpen}>
      <summary>战术图鉴　12 位英雄 · 72 件装备</summary>
      <p>V3.0.11 · 八名设计英雄全部48个路线节点可练习；72件装备可练习配装。</p>
      <section>
        {roster.filter(h=>h.id!=="wolf").map(
          (h) =>
            "core" in h && (
              <article key={h.id}>
                <img className="book-hero pixel-art" src={pixelHeroByKey(h.id)} alt={h.name}/>
                <strong>
                  {h.name}　·　{h.core}
                </strong>
                <p>
                  生命 {h.hp}　物攻 {h.atk}　法攻 {h.matk}
                  <br />
                  双防 {h.def} / {h.mdef}　速度 {h.spd}
                  <br />
                  AP {h.ap}　移动 {h.mov}　射程 {h.rng}　视野 {h.vis}
                </p>
                {h.routes.map((r) => (
                  <p key={r.name}>
                    <small>{r.name}</small>
                    <br />
                    {r.skills.join(" · ")}
                  </p>
                ))}
              </article>
            ),
        )}
      </section>
      {["武器", "头盔", "胸甲", "鞋", "戒指", "饰品"].map((x) => (
        <button key={x} disabled={slot === x} onClick={() => set(x)}>
          {x}
        </button>
      ))}
      <section>
        {equipment
          .slice(1)
          .filter((x) => x[0] === slot)
          .map((x) => (
            <article key={x[1]}>
              {x[1]} · {x[2]}
              <p>{x[3]}</p>
              <small>
                {x[4]} G　评分 {x[5]}　{x[7]}
              </small>
            </article>
          ))}
      </section>
    </details>
  );
}
function statuses(u: any) {
  return [
    u.taunt && "嘲讽",
    u.rage > 0 && "血怒 " + u.rage,
    u.hot > 0 && "潮汐 " + u.hot,
    u.slow > 0 && "魂蚀 " + u.slow,
    u.mark > 0 && "印记 " + u.mark,
    u.under > 0 && "地下",
    u.exposed && "暴露",u.weak&&"攻击削弱",u.healCut&&"重伤",totalShield(u)>0&&"护盾 "+totalShield(u),u.bleed>0&&"流血 "+u.bleed,u.root>0&&"禁锢",u.stun>0&&"眩晕",strongestSlow(u)>0&&"移动−"+strongestSlow(u),u.extraMoveAP>0&&"首步+2AP",
  ]
    .filter(Boolean)
    .join(" · ");
}
function BattleHotkeys({onKey}:{onKey:(key:string)=>boolean}){
  useEffect(()=>{const handle=(e:KeyboardEvent)=>{if(shortcutBlocked(e))return;if(onKey(e.key.toLowerCase()))e.preventDefault()};window.addEventListener("keydown",handle);return()=>window.removeEventListener("keydown",handle)},[onKey]);
  return null;
}
export function Practice({ world, exit, api }: any) {
  const [mask, toggle] = useState(0);
  const [secondTarget,setSecondTarget]=useState(-1);
  const [ballAxis,setBallAxis]=useState(0);
  const [ballPreview,setBallPreview]=useState<4|8>(4);
  const [detail,setDetail] = useState<number | null>(null);
  const [panelOpen,setPanelOpen]=useState(false);
  const [showSkill,setShowSkill]=useState(false);
  const [rangeLevel,setRangeLevel]=useState(0);
  const [panelSide,setPanelSide]=useState<"left"|"right">("left");
  const [popup,setPopup]=useState<"menu"|"roster"|"log"|null>(null);
  const [fullscreen,setFullscreen]=useState(false);
  const stage=useRef<HTMLElement|null>(null);
  useEffect(()=>{
    const change=()=>setFullscreen(document.fullscreenElement===stage.current);
    document.addEventListener("fullscreenchange",change);
    return()=>document.removeEventListener("fullscreenchange",change);
  },[]);
  useEffect(()=>{
    const escape=(e:KeyboardEvent)=>{
      if(e.key!=="Escape")return;
      if(detail!==null)setDetail(null);
      else if(popup)setPopup(null);
      else if(panelOpen){setPanelOpen(false);pick(-1);setShowSkill(false)}
    };
    window.addEventListener("keydown",escape);
    return()=>window.removeEventListener("keydown",escape);
  },[detail,popup,panelOpen]);
  const solo = world.solo === true;
  const [local, save] = useState(() => (solo ? resume() : null));
  const [mapIndex,setMapIndex]=useState(()=>local?.battle?Math.max(0,mapChoices.findIndex(id=>id===local.battle!.mapId)):mapChoices.indexOf("frontier"));
  const [noSave, warn] = useState(false);
  const [remote, set] = useState<any>(null),
    [err, error] = useState(""),
    [legacyBusy, lock] = useState(false),
    [focus, pick] = useState(-1);
  const [manual,setManual]=useState(false),[waypoints,setWaypoints]=useState<number[]>([]),[postPreview,setPostPreview]=useState(false);
  const seasonBattle=world.seasonBattle===true;
  const path = "worlds/" + world.id + (seasonBattle?(world.formalSeason?"/formal-season/battle":"/season/battle"):"/practice");
  const connection=useBattleConnection(seasonBattle,path,{seasonNumber:world.seasonNumber,fixtureId:world.fixtureId},world.slot,api);
  const busy=seasonBattle?connection.state.busy:legacyBusy;
  const s = local ? local.battle?view(local.battle, local.side):null : seasonBattle?connection.state.snapshot:remote;
  const link=seasonBattle?<BattleLink state={connection.state} retry={connection.retry} exit={exit}/>:null;
  function chooseCell(k:number,point?:{x:number;y:number}){
    pick(k);setPopup(null);setPanelOpen(k>=0);if(k<0)setShowSkill(false);
    if(point)setPanelSide(point.x<window.innerWidth*.42?"right":"left");
  }
  function chooseMapCell(k:number,point?:{x:number;y:number}){
    if(!manual){chooseCell(k,point);return;}
    if(!s||busy)return;
    if(k===waypoints.at(-1)){const next=waypoints.slice(0,-1);setWaypoints(next);chooseCell(next.at(-1)??s.units.find((u:any)=>u.id===s.actor)?.pos??-1,point);return;}
    if(!nextMoveSteps(s,waypoints).has(k)){error("请选择路径末端相邻的绿色格");return;}
    setWaypoints([...waypoints,k]);chooseCell(k,point);
  }
  function toggleManual(){
    setManual(v=>!v);setWaypoints([]);setPostPreview(false);
    const p=s?.units.find((u:any)=>u.id===s.actor)?.pos;chooseCell(p??-1);
  }
  async function toggleFullscreen(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else if(stage.current?.requestFullscreen)await stage.current.requestFullscreen();
      else error("当前浏览器不支持隐藏浏览器边框，仍可使用沉浸式战场。");
    }catch{error("浏览器未允许全屏，请使用浏览器的全屏功能。")}
  }

  function update(next: any) {
    if (next)
      set((old: any) => (old && old.version > next.version ? old : next));
  }
  async function act(action: string, target?: number,lineup?:Lineup,movePath?:number[]) {
    if (local) {
      error("");
      try {
        const battle =
          action === "again"
            ? null
            : play(local.battle!, local.side, action, target ?? -1,movePath);
        save({ ...local, battle });
        pick(-1);if(action==="again"){setPanelOpen(false);setPopup(null);setShowSkill(false)}
      } catch (e:any) {
        error(e.message||"无法行动，请检查剩余点数、距离、占格与射线。");
      }
      return;
    }
    if(seasonBattle){if(await connection.send({action,target,lineup,movePath},s?.version)){pick(-1)}return}
    if (busy) return;
    lock(true);
    error("");
    try {
      update(await api(path, { action, target,lineup,movePath, version: s?.version,  }));
      pick(-1);if(action==="again"){setPanelOpen(false);setPopup(null);setShowSkill(false)}
    } catch (e: any) {
      error(e.message);
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    if (solo||seasonBattle) return;
    act("start");
    const timer = setInterval(() => {
      if (!document.hidden)
        api(path)
          .then(update)
          .catch(() => error("同步失败，正在重试"));
    }, 2500);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!local) return;
    try {
      localStorage.setItem(saveKey, JSON.stringify(local));
      warn(false);
    } catch {
      warn(true);
    }
    if (
      !local.battle || local.battle.winner ||
      view(local.battle, local.side).turn === local.side
    )
      return;
    const timer = setTimeout(
      () => save({ ...local, battle: botStep(local.battle!) }),
      360,
    );
    return () => clearTimeout(timer);
  }, [local]);
  useEffect(() => {toggle(0);setWaypoints([]);setManual(false);setPostPreview(false)}, [s?.version]);
  useEffect(()=>{setShowSkill(false);setRangeLevel(0)},[s?.actor,s?.side,s?.round]);
  useEffect(()=>{if(s?.winner)setPanelOpen(true)},[s?.winner]);
  useEffect(()=>{if(!err)return;const t=setTimeout(()=>error(""),5500);return()=>clearTimeout(t)},[err]);

  const top = (
    <>
      <button onClick={exit}>← 返回大厅</button>
      {local && (
        <>
          <select aria-label="选择竞技地图" value={mapIndex} onChange={e=>setMapIndex(Number(e.target.value))}>{mapChoices.map((id,i)=><option key={id} value={i}>{mapDef(id).name}</option>)}</select>
          <button
            onClick={() => {
              if (confirm("清除当前单人练习进度，以所选地图重新开局？")) act("again",mapIndex);
            }}
          >
            开启所选地图
          </button>
          <button
            onClick={() => {
              if (confirm("换边将开始新的单人练习，是否继续？")) {
                save({ side: 3 - local.side, battle: null });setPanelOpen(false);setPopup(null);setShowSkill(false);
                pick(-1);
                error("");
              }
            }}
          >
            换到{local.side === 1 ? "红" : "蓝"}方
          </button>
          {noSave && <p role="alert">浏览器未允许保存，关闭页面会丢失本局。</p>}
        </>
      )}
      {err && <p role="alert">{err}</p>}
    </>
  );
  if((local&&!local.battle)||s?.phase==="draft"){
    const side=local?.side??s.side;
    return <main className="draft-main">{top}<DraftScreen key={side+":"+String(local?mapChoices[mapIndex]:s.mapId)} side={side} locked={s?.lineup} opponentReady={s?.opponentReady} busy={busy} savedBuilds={s?.savedBuilds} saveScope={local?"solo":String(world?.id??world)} submit={line=>{
      if(local){const other=botLineup(3-side,Math.max(2,...Object.values(line.builds??{}).map(b=>b.level)));save({...local,battle:fresh(mapChoices[mapIndex],side===1?[line,other]:[other,line])});}
      else act("draftLock",undefined,line);
    }}/></main>
  }
  if(s?.phase==="finished")return <main><h1 className="pixel-result-heading">赛事已结算</h1><p>{s.winner===0?"平局":s.winner===1?"蓝方获胜":"红方获胜"}</p><MatchReport report={s.report} xpAwards={s.xpAwards} facilityRewards={s.facilityRewards}/><button onClick={exit}>返回赛季中心</button></main>;
  if (!s)
    return (
      <main>
        {top}
        {link}
        <p>{seasonBattle?"正在恢复服务器战场…":"正在进入双河平原…"}</p>
      </main>
    );
  const actor = s.units.find((u: any) => u.id === s.actor),
    mine = s.turn === s.side && !s.winner;
  const unit = (k: number) => s.units.find((u: any) => u.pos === k && !u.under);
  const hole = (k: number) => s.holes?.find((h: any) => h.pos === k);
  const id = actor?.id;
  const targets =
    mine && id === 0
      ? s.units.filter(
          (u: any) =>
            u.side !== s.side &&
            u.id !== 8 &&
            !u.protection &&
            !tileOf(s,u.pos).spawn &&
            distance(actor.pos, u.pos) <= 3,
        )
      : [];
  const offensive = [1,6,9,11].includes(id);
  const disabled =
    !actor ||
    actor.cd > 0 ||
    unitLevel(actor)<2 ||
    actor.ap < skillCost(actor,costs[id],isSpell(id)) ||
    !!actor.under ||
    (offensive &&
      (actor.hit || actor.protection || !!tileOf(s,actor.pos).spawn));

  const legacyPreviewCells=mine&&actor?.id===3&&actor.build?.route===1&&focus>=0&&(ballPreview===4?branchHint(s,packTargets(focus,ballAxis),4):branchHint(s,focus,8))?(ballPreview===4?ballCells(s.mapId,focus,ballAxis):mapDef(s.mapId).tiles.flatMap((_,k)=>distance(focus,k)<=2?[k]:[])):[];
  const rangeActive=showSkill&&mine&&!!actor&&(rangeLevel===0||!!activeBranch(actor,rangeLevel));
  const castTargets=rangeActive?castCandidates(s,rangeLevel,ballAxis):[];
  const areaFocus=rangeLevel&&actor&&activeBranch(actor,rangeLevel)?.target==="self"?actor.pos:focus;
  const previewCells=rangeActive?castArea(s,rangeLevel,areaFocus,ballAxis,secondTarget):legacyPreviewCells;
  const coreEstimate=focus>=0?skillDamageHint(s,focus):null;
  const manualRoute=manual?validateMovePath(s,waypoints):null;
  const moveRoute=mine&&focus>=0?(manual?manualRoute??undefined:movementRoutes(s).get(focus)):undefined;
  const projected=postPreview&&moveRoute?projectedMove(s,moveRoute):null;
  const postAttacks=projected?mapDef(s.mapId).tiles.flatMap((_,k)=>attackHint(projected,k)?[k]:[]):[];
  const postSkills=projected?[...new Set([0,4,6,8].flatMap(l=>castCandidates(projected,l,ballAxis)))]:[];
  const confirmMove=()=>{if(moveRoute&&!busy)void act("move",moveRoute.path.at(-1),undefined,manual?waypoints:undefined)};
  const selected = unit(focus),preview=focus>=0?damageHint(s,focus):null,
    cell = tileOf(s,focus),feature=getFeature(s,focus),board=mapDef(s.mapId);
  const button = (a: string, t: string, off = false, k?: number) => (
    <button disabled={busy || !mine || off} onClick={() => act(a, k)}>
      {t}
    </button>
  );
  const detailed = s.units.find((u:any)=>u.id===detail) || s.bench.find((u:any)=>u.id===detail);
  const heroCard=(v:any,bench=false)=>(
    <div className={"hero-status "+(v.id===s.actor?"acting":"")} key={v.id}>
      <button className="hero-name" style={{color:team[v.side]}} onClick={()=>{if(v.pos>=0)chooseCell(v.pos);setDetail(v.id);setPopup(null)}}><img className="status-portrait pixel-art" src={heroImage(v.id)} alt=""/><span>{roster[v.id].name}</span></button>
      <div className="status-hp"><i style={{width:(100*v.hp/unitStats(v).hp)+"%",background:team[v.side]}}/></div>
      <small>{v.hp?v.hp+"/"+unitStats(v).hp+" HP":Math.max(0,v.ready-s.round)+" 轮后复活"} {v.id===s.actor?" · 行动中":""}</small>
      {bench&&mine&&actor&&v.hp>0&&tileOf(s,actor.pos)?.spawn&&button("swap","换入 · 3",v.ready>s.round||actor.ap<3,v.id)}
      {v.under>0&&<small>地下</small>}
    </div>
  );
  return (
    <main className="drill battle-field immersive-battle" ref={stage}>
      <BattleHotkeys onKey={key=>{
        if(detail!==null||popup||busy||!mine||!actor)return false;
        if(key==="m"){toggleManual();return true}
        if(manual)return false;
        if(key==="t"){const cells=board.tiles.flatMap((_,k)=>attackHint(s,k)?[k]:[]),next=cycleTarget(cells,focus);if(next>=0)chooseCell(next);else error("当前没有可攻击目标");return true}
        if(["1","2","3","4"].includes(key)){const lv=[0,4,6,8][Number(key)-1];if(actor.id===8&&lv===0||lv!==0&&!activeBranch(actor,lv)){error("当前技能尚未解锁");return true}setPanelOpen(true);setRangeLevel(lv);setShowSkill(true);return true}
        return false;
      }}/>
      <div className="arena new-arena">
        <BattleMap s={s} focus={focus} pick={chooseMapCell} quickMove={manual?undefined:k=>{if(!busy&&mine&&movementRoutes(s).has(k))void act("move",k)}} manual={manual} manualRoute={manualRoute??undefined} nextSteps={manual?nextMoveSteps(s,waypoints):undefined} toggleManual={toggleManual} canPlan={mine&&!!actor&&!busy} postAttacks={postAttacks} postSkills={postSkills} busy={busy} showSkill={showSkill} setShowSkill={setShowSkill} previewCells={previewCells} castTargets={castTargets} rangeLevel={rangeActive?rangeLevel:-1}/>
      </div>
      {link}
      <nav className="immersive-nav" aria-label="战场菜单">
        <button aria-expanded={popup==="menu"} onClick={()=>setPopup(p=>p==="menu"?null:"menu")}><span className="hud-glyph">☰</span> 菜单</button>
        <button aria-expanded={popup==="roster"} onClick={()=>setPopup(p=>p==="roster"?null:"roster")}>阵容</button>
        <button aria-expanded={popup==="log"} onClick={()=>setPopup(p=>p==="log"?null:"log")}>战报</button>
        <button onClick={toggleFullscreen} title="切换浏览器全屏">{fullscreen?"退出全屏":"全屏"}</button>
      </nav>
      <header className="battle-score immersive-score">
        <div className="score-side" style={{color:team[1]}}><small>蓝方</small><b>{s.mode===1?"—":s.score[0]}</b><small>{s.mode===1?"单挑":"/12"}</small></div>
        <div className="score-map"><strong>{board.name.split(" · ")[0]}</strong><small>第 {s.round} 轮 · {world.seasonBattle?(world.formalSeason?"正式赛事":"测试赛事"):solo?"单人练习":"双人对战"}</small></div>
        <div className="score-side" style={{color:team[2]}}><small>红方</small><b>{s.mode===1?"—":s.score[1]}</b><small>{s.mode===1?"单挑":"/12"}</small></div>
      </header>
      <div className="initiative immersive-initiative" aria-label="本轮可见行动顺序">
        {(s.initiative||[]).map((i:number,index:number)=>{
          const v=s.units.find((u:any)=>u.id===i);
          return v&&<button key={i} className={i===s.actor?"initiative-active":""} style={{borderColor:team[v.side]}} onClick={()=>{chooseCell(v.pos);setDetail(i)}} title={(i===s.actor?"当前行动": "后续可见行动 "+(index+1))+" · "+roster[i].name+" · SPD "+unitStats(v).spd}>
            <img className="pixel-art" src={heroImage(i)} alt={roster[i].name}/><span>{roster[i].name.split("·")[0]}<small>{i===s.actor?"行动中":"#"+(index+1)} · {unitStats(v).spd} SPD</small></span>
          </button>
        })}
        {(s.initiative||[]).length===0&&<small>当前无可见行动者</small>}
      </div>
      {popup&&<section className={"battle-popup "+popup+"-popup"} role="dialog" aria-label={popup==="menu"?"战场菜单":popup==="roster"?"双方阵容":"战况记录"}>
        <header className="popup-heading"><strong>{popup==="menu"?"战场菜单":popup==="roster"?"双方阵容":"战况记录"}</strong><button className="popup-close" aria-label="关闭弹窗" onClick={()=>setPopup(null)}>×</button></header>
        {popup==="menu"&&<div className="popup-content"><div className="battle-top">{top}</div><p>滚轮缩放 · 按住拖动 · 点击英雄或地图格执行行动 · Esc 关闭弹窗。</p><p>快捷键：M 自选路线 · T 循环锁定可攻击目标 · 1/2/3/4 预览核心/Lv.4/Lv.6/Lv.8 技能。快捷键不会直接施法或攻击。</p><p>{s.mode===1?"首位正式英雄阵亡判负；伴生狼不计。":"轮末中央祭坛人数占优得 1 分，先到 12 分获胜。"}</p><a href="/art/openciv/CREDITS.txt" target="_blank" rel="noreferrer">旧版素材署名 · OpenCiv CC BY 4.0</a></div>}
        {popup==="roster"&&<div className="popup-content roster-columns"><div><h3>己方首发</h3>{s.units.filter((u:any)=>u.side===s.side).map((u:any)=>heroCard(u))}<h3>替补席</h3>{s.bench.length?s.bench.map((u:any)=>heroCard(u,true)):<small>无待命英雄</small>}</div><div><h3>可见敌方</h3>{s.units.filter((u:any)=>u.side!==s.side).map((u:any)=>heroCard(u))}{!s.units.some((u:any)=>u.side!==s.side)&&<small>尚未发现敌方英雄</small>}<p className="side-note">森林遮蔽中的英雄仅在规则允许时显示。</p></div></div>}
        {popup==="log"&&<div className="popup-content"><BattleLog events={s.events}/></div>}
      </section>}
      {err&&<div className="battle-toast" role="alert">{err}<button aria-label="关闭提示" onClick={()=>error("")}>×</button></div>}
      {!panelOpen&&<button className="action-launcher" onClick={()=>{setPanelOpen(true);setPanelSide("left");setPopup(null)}} aria-label="打开人物操作">
        {actor&&<img src={heroImage(actor.id)} className="pixel-art" alt=""/>}
        <span><b>{s.winner?"对局结束":mine&&actor?roster[actor.id].name:solo?"电脑行动中":"等待对方行动"}</b><small>{mine&&actor&&!s.winner?actor.ap+"/"+unitStats(actor).ap+" AP · 点击操作":"点击查看"} </small></span><span className="launcher-arrow">⌃</span>
      </button>}
      {panelOpen&&<article className={"battle-dock command-popup command-"+panelSide} role="dialog" aria-label="人物操作">
        <header className="popup-heading"><div><small>{focus>=0?"目标操作":"英雄操作"}</small><strong>{focus>=0&&cell?selected?roster[selected.id].name:feature?featureInfo[feature.kind].name:cell.terrain:actor?roster[actor.id].name:"战场行动"}</strong></div><button className="popup-close" aria-label="关闭人物操作" onClick={()=>{setPanelOpen(false);pick(-1);setShowSkill(false)}}>×</button></header>
        <div className="command-scroll">
          <div className="dock-status">
          <small>
            {world.club} · {s.side === 1 ? "蓝方" : "红方"}
          </small>
          <h2 className={"turn-indicator "+(s.winner?"pixel-result-heading":"")}>
            {s.winner
              ? s.winner === s.side
                ? "胜利"
                : "对方获胜"
              : mine
                ? "轮到你行动"
                : solo
                  ? "电脑行动中…"
                  : "等待对方行动"}
          </h2>
          {actor && (
            <div className="dock-actor"><button className="actor-portrait-button" aria-label="行动英雄详情" onClick={()=>setDetail(actor.id)}><img className="pixel-art" src={heroImage(actor.id)} alt={roster[actor.id].name}/></button><p>
              {roster[actor.id].name}　HP {actor.hp}
              <br />
              AP {actor.ap}/{unitStats(actor).ap}　剩余移动 {actor.moves}　
              {actor.hit ? "已攻击" : "未攻击"}
              {actor.protection ? " · 保护中" : ""}
              <br />
              <span className="ap-pips" aria-label={"剩余 AP "+actor.ap+" / "+unitStats(actor).ap}>{Array.from({length:Math.max(unitStats(actor).ap,actor.ap)},(_,i)=><i key={i} className={i<actor.ap?"available":""}/>)}</span>
              <small>{statuses(actor)}</small>
            </p></div>
          )}
          </div>
          <div className="dock-actions">
          {s.winner ? (
            world.seasonBattle?<button onClick={exit}>返回赛季中心</button>:<><MatchReport report={s.report}/><select aria-label="选择下一局地图" value={mapIndex} onChange={e=>setMapIndex(Number(e.target.value))}>{mapChoices.map((id,i)=><option key={id} value={i}>{mapDef(id).name}</option>)}</select><button onClick={() => act("again",mapIndex)}>再开一局</button></>
          ) : (
            <>
              <p className="target-info">
                {cell
                  ? cell.terrain +
                    " (" +
                    cell.q +
                    ", " +
                    cell.r +
                    ") " +
                    (cell.ap ? cell.ap + " AP" : "不可通行")
                  : "选择青色范围内任意目的地，自动规划多格路径。"}
                <br />
                {selected && <button className="target-detail" onClick={()=>setDetail(selected.id)}>英雄详情 ↗</button>}
                {selected &&
                  roster[selected.id].name +
                    " · HP " +
                    selected.hp +
                    (selected.protection ? " · 保护中" : "") +
                    " " +
                    statuses(selected)}
                {hole(focus) && " 洞口 HP " + hole(focus).hp}
                {feature&&<span className="feature-detail"><b>{feature.kind==="wall"&&!feature.hp?"已摧毁 · 可通行":featureInfo[feature.kind].name}{feature.kind==="wall"&&!!feature.hp?" · HP "+feature.hp+"/"+(feature.maxHP??24):""}</b><small>{featureInfo[feature.kind].description}{feature.kind==="spring"&&(feature.readyRound??1)>s.round?" · 冷却 "+(feature.readyRound!-s.round)+"轮":""}</small></span>}
                {cell?.terrain==="草丛"&&<small className="feature-detail">草丛：非相邻敌军无法发现藏身英雄，攻击后暴露。</small>}
                {cell?.terrain==="山地"&&s.mapId!=="classic"&&<small className="feature-detail">高地：视野+1、防御+5、攻击低地+10%伤害倍率。</small>}
              </p>
              {manual&&<div className="move-summary"><b>自选路线 · {waypoints.length} 格</b><small>逐格点击相邻绿格，点击最后一格撤回。</small><button disabled={!waypoints.length} onClick={()=>{const next=waypoints.slice(0,-1);setWaypoints(next);chooseCell(next.at(-1)??actor.pos)}}>撤回一步</button><button onClick={toggleManual}>退出自选路线</button></div>}
              {moveRoute&&<div className="move-summary"><b>{moveRoute.steps} 格 · {moveRoute.ap} AP</b><small>预计剩余 {actor.ap-moveRoute.ap} AP / {moveRoute.remainingMov} MOV{moveRoute.hazards?" · 途经危险地形":""}</small><small>沿途按格结算，遭遇阻挡或控制可提前停止。</small><button aria-pressed={postPreview} onClick={()=>setPostPreview(v=>!v)}>{postPreview?"关闭落点预览":"预览移动后攻击与技能"}</button>{postPreview&&<small>{projected?`预计可攻击目标 ${postAttacks.length} · 技能候选格 ${postSkills.length}（仅当前已知视野）`:"移动后AP耗尽，将结束行动"}</small>}</div>}{preview&&<div className="target-damage">预计普攻伤害 <b>{preview.min}–{preview.max}</b> HP <small>含暴击可能、不含反击与追加伤害</small></div>}
              <div className="dock-buttons">
              <button disabled={busy||!mine||!moveRoute} onClick={confirmMove}>{moveRoute?"移动 · "+moveRoute.ap+" AP":"移动"}</button>
              {button(
                "attack",
                "普攻 · 2",
                !attackHint(s,focus),
                focus,
              )}
              {feature&&(feature.kind==="portal"||feature.kind==="spring")&&button("interact",feature.kind==="portal"?"传送 · 2":"圣泉治疗 · 2",!interactHint(s,focus),focus)}
              {button("end", "结束行动")}
              </div>
            </>
          )}
          </div>
          <div className="dock-skills">
          {mine&&actor&&gearActions(actor,unitStats(actor).hp).length>0&&<div className="ability"><b>装备主动技能</b>{gearActions(actor,unitStats(actor).hp).map(g=><div key={g.action}>{button(g.action,g.name+(g.used?" · 已使用":""),!g.enabled,actor.pos)}</div>)}</div>}
          {mine&&actor&&(actor.gearAim||actor.gearFree||actor.gearEscape)&&<small>{actor.gearAim?"瞄准：本行动禁止移动":actor.gearFree?"游侠：下一步免费（仍占MOV）":"脱战步：首次移动少1AP"}</small>}

          {mine && actor && id !== 8 && (
            <div className="ability">
              <div className="ability-title"><b className="skill-title345"><SkillIcon id={id}/>
                Lv.2　{unitLevel(actor)<2?"未解锁 · ":""}{"core" in roster[id] ? (roster[id] as any).core : ""}
              </b><button className="skill-range-toggle" aria-pressed={showSkill} onClick={()=>{setRangeLevel(0);setShowSkill(!(showSkill&&rangeLevel===0))}}>{showSkill&&rangeLevel===0?"隐藏范围":"显示技能范围"}</button></div>
              <div>{help[id]}</div>{coreEstimate&&<small className="skill-estimate">直击预计 {coreEstimate.min}–{coreEstimate.max} HP（不含反击、分担及后续伤害）</small>}
              <small>
                {skillCost(actor,costs[id],isSpell(id))} AP ·{" "}
                {actor.cd
                  ? "冷却剩余 " + actor.cd + " 回合"
                  : "冷却 " + ((id===0||id===3||id===9)&&hasNode(actor,0,4)?2:cds[id]) + " 回合"}
              </small>
              <br />
              {id === 0 &&
                (targets.length === 0 ? (
                  <div>暂无范围内目标</div>
                ) : (
                  targets.map((v: any) => (
                    <button
                      key={v.id}
                      aria-pressed={!!(mask & (1 << v.id))}
                      disabled={!(mask&(1<<v.id))&&targets.filter((x:any)=>mask&(1<<x.id)).length>= (hasNode(actor,0,8)?4:3)}
                      onClick={() => toggle(mask ^ (1 << v.id))}
                    >
                      {mask & (1 << v.id) ? "✓ " : ""}
                      {roster[v.id].name}
                    </button>
                  ))
                ))}
              {!actor.under &&
                button(
                  "skill",
                  id === 3 ? "引力" : id === 5 ? "开启血怒" : "施放技能",
                  disabled || unitLevel(actor)<2 || (id === 0 ? !mask : !skillHint(s,id===5?actor.pos:focus)),
                  id === 0 ? mask : id===5?actor.pos:focus,
                )}
              {id === 3 && button("push", "斥力", disabled||actor.root||unitLevel(actor)<2||!s.units.some((v:any)=>!v.under&&v.side!==s.side&&!v.protection&&!tileOf(s,v.pos)?.spawn&&distance(actor.pos,v.pos)===1))}
              {id === 4 &&
                (actor.under ? (
                  button("exitHole", "出洞 · 1", focus < 0, focus)
                ) : (
                  <>
                    {button("enterHole", "入地 · 1", !hole(focus)?.done, focus)}
                    {button("removeHole", "拆洞 · 1", !hole(focus), focus)}
                  </>
                ))}
            </div>
          )}
          {mine&&actor&&actor.build&&actor.build.route!==null&&actor.id!==undefined&&<div className="ability"><b>Lv.{unitLevel(actor)} · {(roster[id===8?1:id] as any).routes[actor.build.route].name}</b>{(roster[id===8?1:id] as any).routes[actor.build.route].skills.map((name:string,i:number)=>{
             const level=4+i*2;const node=branchNodes[id===8?1:id]?.find(n=>n.level===level&&n.route===actor.build.route);
             const active=activeBranch(actor,level);
             const pair=active?.target==="double"||active?.target==="burrow"||active?.target==="pairCells";
             const candidates=active?.target==="pairCells"&&focus>=0?mapDef(s.mapId).tiles.flatMap((_,pos)=>branchHint(s,packTargets(focus,pos),level)?[{pos,id:-1}]:[]):pair&&focus>=0?s.units.filter((v:any)=>!v.under&&v.side!==s.side&&v.id!==8&&branchHint(s,packTargets(focus,v.pos),level)):[];
             const second=candidates.some((v:any)=>v.pos===secondTarget)?secondTarget:candidates[0]?.pos??-1;
             const estimate=active&&focus>=0?skillDamageHint(s,focus,level):null;
             const target=active?.target==="self"?actor.pos:(active?.target==="ball"||active?.target==="line")&&focus>=0?packTargets(focus,ballAxis):pair&&focus>=0&&second>=0?packTargets(focus,second):focus;
             return <div className="branch-skill" key={name}><strong className="skill-title345"><SkillIcon id={id} kind={node?.ap?"hero":"passive"}/>Lv.{level} {name}</strong><small>{unitLevel(actor)<level?"等级未解锁":!node?"规则待确认 · 暂未接入":node.desc}</small>{(active?.target==="ball"||active?.target==="line")&&<><small>点击地图选中心，再选轴向</small><select aria-label="引斥球轴向" value={ballAxis} onChange={e=>{setBallAxis(Number(e.target.value));setBallPreview(4);setRangeLevel(level);setShowSkill(true)}}><option value={0}>轴向Ⅰ</option><option value={1}>轴向Ⅱ</option><option value={2}>轴向Ⅲ</option></select><button onClick={()=>{setBallPreview(4);setRangeLevel(level);setShowSkill(true)}}>{active.target==="line"?"预览3格":"预览9格"}</button></>}{active&&actor.id===3&&active.route===1&&level===8&&<button onClick={()=>{setBallPreview(8);setRangeLevel(8);setShowSkill(true)}}>预览19格</button>}{pair&&<><small>{active.target==="burrow"?"先点击地图选择出洞空格":"先点击地图选择第一目标"}</small><select aria-label={active.target==="burrow"?"出洞攻击目标":"第二攻击目标"} value={second} onChange={e=>setSecondTarget(Number(e.target.value))}><option value={-1}>请选择合法目标</option>{candidates.map((v:any)=><option key={v.id} value={v.pos}>{v.id===-1?"格子 "+v.pos:roster[v.id].name}</option>)}</select></>}{active&&<><button className="skill-range-toggle" aria-pressed={showSkill&&rangeLevel===level} onClick={()=>{setRangeLevel(level);setShowSkill(!(showSkill&&rangeLevel===level))}}>{showSkill&&rangeLevel===level?"关闭路线预览":"预览路线范围"}</button>{estimate&&<small className="skill-estimate">直击预计 {estimate.min}–{estimate.max} HP（不含反击、分担及后续伤害）</small>}{button("branch"+level,name+" · "+skillCost(actor,active.ap!,isSpell(id))+" AP",pair&&second<0||!branchHint(s,target,level),target)}<small>冷却 {actor.branchCd?.[level]||0}/{active.cd}</small></>}</div>})}</div>}

          {(!mine || !actor || id === 8&&!activeBranch(actor,4))&&<small>当前没有可操作的英雄技能</small>}
          </div>
        </div>
      </article>}
      {detailed&&<div className="hero-overlay" role="presentation" onClick={()=>setDetail(null)}>
        <article className="hero-detail-modal" role="dialog" aria-modal="true" aria-label="英雄详情" onClick={e=>e.stopPropagation()}>
          <button autoFocus onClick={()=>setDetail(null)}>关闭 ×</button>
          <div className="detail-portrait"><img className="pixel-art" src={heroImage(detailed.id)} alt=""/><h2 style={{color:team[detailed.side]}}>{roster[detailed.id].name} · Lv.{unitLevel(detailed)}</h2></div>
          <div className="hero-detail-grid">
            <p>生命 <b>{detailed.hp}/{unitStats(detailed).hp}</b></p><p>物理攻击 <b>{unitStats(detailed).atk}</b></p>
            <p>法术攻击 <b>{unitStats(detailed).matk}</b></p><p>物理防御 <b>{unitStats(detailed).def}</b></p>
            <p>法术防御 <b>{unitStats(detailed).mdef}</b></p><p>速度 <b>{unitStats(detailed).spd}</b></p>
            <p>移动 <b>{unitStats(detailed).mov}</b></p><p>射程 <b>{unitStats(detailed).rng}</b></p>
            <p>视野 <b>{unitStats(detailed).vis}</b></p><p>AP <b>{detailed.ap}/{unitStats(detailed).ap}</b></p>
          </div>
          {detailed.id!==8&&<div className="ability"><b className="skill-title345"><SkillIcon id={detailed.id}/>{(roster[detailed.id] as any).core}</b><p>{help[detailed.id]}</p><small>{costs[detailed.id]} AP · 冷却 {detailed.cd||0}</small></div>}
          {detailed.id!==8&&<HeroTree key={detailed.id} id={detailed.id} progress={detailed.build??{level:unitLevel(detailed),route:null}}/>}
          {detailed.id!==8&&detailed.build?.equipment&&<div className="ability"><b>装备 · {gearOf(detailed).score}/100</b>{slots.map(slot=>{const g=detailed.build.equipment.items[slot];return <p key={slot} className="skill-title345"><EquipmentIcon name={g?.name} slot={slot}/>{slot}：{g?g.name+" +"+g.level:"未穿戴"}</p>})}<small>{gearOf(detailed).effects.join(" · ")}</small>{detailed.build.equipment.medkit&&<p>应急药包：{detailed.gearUsed?.["药包"]?"已使用":"可用"}</p>}</div>}
          <p>{statuses(detailed)}</p>
        </article>
      </div>}
    </main>
  );
}

