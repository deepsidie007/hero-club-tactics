import DraftScreen from "./DraftScreen";
import {botLineup} from "./draft";
import type {Lineup} from "./hex";
import React, { useState, useEffect } from "react";
import { equipment, map } from "./catalog";
import { botStep, resume, saveKey } from "./solo";
import { roster, distance, fresh, play, view, help, cds, costs } from "./hex";
import BattleMap, {team} from "./BattleMap";
import {moveHint, attackHint, skillHint, interactHint, tileOf} from "./battleMapMath";
import {BattleLog,heroImage} from "./BattleEffects";
import {mapDef,mapChoices,featureInfo,getFeature} from "./mapFeatures";
export function Book() {
  const [slot, set] = useState("武器");
  return (
    <details className="book">
      <summary>战术图鉴　12 位英雄 · 72 件装备</summary>
      <p>V3.0.7 · 练习局已开放二级核心技能。分支与装备仅供预览。</p>
      <section>
        {roster.filter(h=>h.id!=="wolf").map(
          (h) =>
            "core" in h && (
              <article key={h.id}>
                <img className="book-hero pixel-art" src={"/art/heroes/"+h.id+".png"} alt={h.name}/>
                <strong>
                  {h.name}　·　{h.core}
                </strong>
                <p>
                  生命 {h.hp}　物攻 {h.atk}　法攻 {h.matk}
                  <br />
                  双防 {h.def} / {h.mdef}　速度 {h.spd}
                  <br />
                  移动 {h.mov}　射程 {h.rng}　视野 {h.vis}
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
    u.guard && "防御",
    u.taunt && "嘲讽",
    u.rage > 0 && "血怒 " + u.rage,
    u.hot > 0 && "潮汐 " + u.hot,
    u.slow > 0 && "魂蚀 " + u.slow,
    u.mark > 0 && "印记 " + u.mark,
    u.under > 0 && "地下",
    u.exposed && "暴露",
  ]
    .filter(Boolean)
    .join(" · ");
}
export function Practice({ world, exit, api }: any) {
  const [mask, toggle] = useState(0);
  const [detail,setDetail] = useState<number | null>(null);
  useEffect(()=>{
    if(detail===null)return;
    const escape=(e:KeyboardEvent)=>{if(e.key==="Escape")setDetail(null)};
    window.addEventListener("keydown",escape);
    return()=>window.removeEventListener("keydown",escape);
  },[detail]);
  const solo = world.solo === true;
  const [local, save] = useState(() => (solo ? resume() : null));
  const [mapIndex,setMapIndex]=useState(()=>local?.battle?Math.max(0,mapChoices.findIndex(id=>id===local.battle!.mapId)):mapChoices.indexOf("frontier"));
  const [noSave, warn] = useState(false);
  const [remote, set] = useState<any>(null),
    [err, error] = useState(""),
    [busy, lock] = useState(false),
    [focus, pick] = useState(-1);
  const s = local ? local.battle?view(local.battle, local.side):null : remote;
  const path = "worlds/" + world.id + "/practice";
  function update(next: any) {
    if (next)
      set((old: any) => (old && old.version > next.version ? old : next));
  }
  async function act(action: string, target?: number,lineup?:Lineup) {
    if (local) {
      error("");
      try {
        const battle =
          action === "again"
            ? null
            : play(local.battle!, local.side, action, target ?? -1);
        save({ ...local, battle });
        pick(-1);
      } catch (e:any) {
        error(e.message||"无法行动，请检查剩余点数、距离、占格与射线。");
      }
      return;
    }
    if (busy) return;
    lock(true);
    error("");
    try {
      update(await api(path, { action, target,lineup, version: s?.version }));
      pick(-1);
    } catch (e: any) {
      error(e.message);
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    if (solo) return;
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
  useEffect(() => toggle(0), [s?.version]);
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
                save({ side: 3 - local.side, battle: null });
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
    return <main className="draft-main">{top}<DraftScreen key={side+":"+String(local?mapChoices[mapIndex]:s.mapId)} side={side} locked={s?.lineup} opponentReady={s?.opponentReady} busy={busy} submit={line=>{
      if(local){const other=botLineup(3-side);save({...local,battle:fresh(mapChoices[mapIndex],side===1?[line,other]:[other,line])});}
      else act("draftLock",undefined,line);
    }}/></main>
  }
  if (!s)
    return (
      <main>
        {top}
        <p>正在进入双河平原…</p>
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
    actor.ap < costs[id] ||
    !!actor.under ||
    (offensive &&
      (actor.hit || actor.protection || !!tileOf(s,actor.pos).spawn));

  const selected = unit(focus),
    cell = tileOf(s,focus),feature=getFeature(s,focus),board=mapDef(s.mapId);
  const button = (a: string, t: string, off = false, k?: number) => (
    <button disabled={busy || !mine || off} onClick={() => act(a, k)}>
      {t}
    </button>
  );
  const detailed = s.units.find((u:any)=>u.id===detail) || s.bench.find((u:any)=>u.id===detail);
  const heroCard=(v:any,bench=false)=>(
    <div className={"hero-status "+(v.id===s.actor?"acting":"")} key={v.id}>
      <button className="hero-name" style={{color:team[v.side]}} onClick={()=>{if(v.pos>=0)pick(v.pos);setDetail(v.id)}}><img className="status-portrait pixel-art" src={heroImage(v.id)} alt=""/><span>{roster[v.id].name}</span></button>
      <div className="status-hp"><i style={{width:(100*v.hp/roster[v.id].hp)+"%",background:team[v.side]}}/></div>
      <small>{v.hp?v.hp+"/"+roster[v.id].hp+" HP":Math.max(0,v.ready-s.round)+" 轮后复活"} {v.id===s.actor?" · 行动中":""}</small>
      {bench&&mine&&actor&&v.hp>0&&tileOf(s,actor.pos)?.spawn&&button("swap","换入 · 3",v.ready>s.round||actor.ap<3,v.id)}
      {v.under>0&&<small>地下</small>}
    </div>
  );
  return (
    <main className="drill battle-field">
      <div className="battle-top">{top}</div>
      <header className="battle-score">
        <div style={{color:team[1]}}>蓝方 <b>{s.score[0]}</b><small>/12</small></div>
        <div><strong>{board.name}</strong><small>{solo?"单人对电脑":"双人练习战"} · 第 {s.round} 轮</small></div>
        <div style={{color:team[2]}}><b>{s.score[1]}</b><small>/12</small> 红方</div>
      </header>
      <div className="initiative"><small>本轮可见行动顺序</small>
        {(s.initiative||[]).map((i:number)=>{
          const v=s.units.find((u:any)=>u.id===i);
          return v&&<button key={i} className={i===s.actor?"initiative-active":""} style={{borderColor:team[v.side]}} onClick={()=>{pick(v.pos);setDetail(i)}} title={roster[i].name+" · SPD "+roster[i].spd}>
            <img className="pixel-art" src={heroImage(i)} alt=""/><span>{roster[i].name.split("·")[0]}<small>{roster[i].spd} SPD</small></span>
          </button>
        })}
        {(s.initiative||[]).length===0&&<small>当前无可见行动者</small>}
      </div>
      <div className="arena new-arena">
        <aside className="battle-side"><h3>己方阵容</h3>
          {s.units.filter((u:any)=>u.side===s.side).map((u:any)=>heroCard(u))}
          <h3>替补席</h3>{s.bench.length?s.bench.map((u:any)=>heroCard(u,true)):<small>无待命英雄</small>}
        </aside>
        <BattleMap s={s} focus={focus} pick={pick} busy={busy}/>
        <aside className="battle-side enemy-side"><h3>可见敌方</h3>
          {s.units.filter((u:any)=>u.side!==s.side).map((u:any)=>heroCard(u))}
          {!s.units.some((u:any)=>u.side!==s.side)&&<small>尚未发现敌方英雄</small>}
          <p className="side-note">森林遮蔽中的英雄仅在规则允许时显示。</p>
          <BattleLog events={s.events}/>
        </aside>
        <article className="battle-dock">
          <div className="dock-status">
          <small>
            {world.club} · {s.side === 1 ? "蓝方" : "红方"}
          </small>
          <h2>
            {s.winner
              ? s.winner === s.side
                ? "练习胜利"
                : "对方获胜"
              : mine
                ? "轮到你行动"
                : solo
                  ? "电脑行动中…"
                  : "等待对方行动"}
          </h2>
          {actor && (
            <div className="dock-actor"><img className="pixel-art" src={heroImage(actor.id)} alt={roster[actor.id].name}/><p>
              {roster[actor.id].name}　HP {actor.hp}
              <br />
              AP {actor.ap}　剩余移动 {actor.moves}　
              {actor.hit ? "已攻击" : "未攻击"}
              {actor.protection ? " · 保护中" : ""}
              <br />
              <span className="ap-pips" aria-label={"剩余 AP "+actor.ap}>{Array.from({length:actor.id===8?4:8},(_,i)=><i key={i} className={i<actor.ap?"available":""}/>)}</span>
              <small>{statuses(actor)}</small>
            </p></div>
          )}
          </div>
          <div className="dock-skills">
          {mine && actor && id !== 8 && (
            <div className="ability">
              <b>
                Lv.2　{"core" in roster[id] ? (roster[id] as any).core : ""}
              </b>
              <div>{help[id]}</div>
              <small>
                {costs[id]} AP ·{" "}
                {actor.cd
                  ? "冷却剩余 " + actor.cd + " 回合"
                  : "冷却 " + cds[id] + " 回合"}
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
                      disabled={!(mask&(1<<v.id))&&targets.filter((x:any)=>mask&(1<<x.id)).length>=3}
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
                  disabled || (id === 0 ? !mask : !skillHint(s,[5,10].includes(id)?actor.pos:focus)),
                  id === 0 ? mask : [5,10].includes(id)?actor.pos:focus,
                )}
              {id === 3 && button("push", "斥力", disabled||!s.units.some((v:any)=>!v.under&&v.side!==s.side&&!v.protection&&!tileOf(s,v.pos)?.spawn&&distance(actor.pos,v.pos)===1))}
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
          {(!mine || !actor || id === 8)&&<small>当前没有可操作的英雄技能</small>}
          </div>
          <div className="dock-actions">
          {s.winner ? (
            <><select aria-label="选择下一局地图" value={mapIndex} onChange={e=>setMapIndex(Number(e.target.value))}>{mapChoices.map((id,i)=><option key={id} value={i}>{mapDef(id).name}</option>)}</select><button onClick={() => act("again",mapIndex)}>再开一局</button></>
          ) : (
            <>
              <p>
                {cell
                  ? cell.terrain +
                    " (" +
                    cell.q +
                    ", " +
                    cell.r +
                    ") " +
                    (cell.ap ? cell.ap + " AP" : "不可通行")
                  : "点击格子查看，逐格移动。"}
                <br />
                {selected && <button onClick={()=>setDetail(selected.id)}>英雄详情</button>}
                {selected &&
                  roster[selected.id].name +
                    " · HP " +
                    selected.hp +
                    (selected.protection ? " · 保护中" : "") +
                    " " +
                    statuses(selected)}
                {hole(focus) && " 洞口 HP " + hole(focus).hp}
                {feature&&<span className="feature-detail"><b>{feature.kind==="wall"&&!feature.hp?"已摧毁 · 可通行":featureInfo[feature.kind].name}{feature.kind==="wall"&&!!feature.hp?" · HP "+feature.hp+"/24":""}</b><small>{featureInfo[feature.kind].description}{feature.kind==="spring"&&(feature.readyRound??1)>s.round?" · 冷却 "+(feature.readyRound!-s.round)+"轮":""}</small></span>}
                {cell?.terrain==="草丛"&&<small className="feature-detail">草丛：非相邻敌军无法发现藏身英雄，攻击后暴露。</small>}
                {cell?.terrain==="山地"&&s.mapId!=="classic"&&<small className="feature-detail">高地：视野+1、防御+5、攻击低地+10%伤害倍率。</small>}
              </p>
              <div className="dock-buttons">
              {button(
                "move",
                "移动",
                !moveHint(s,focus),
                focus,
              )}
              {button(
                "attack",
                "普攻 · 2",
                !attackHint(s,focus),
                focus,
              )}
              {feature&&(feature.kind==="portal"||feature.kind==="spring")&&button("interact",feature.kind==="portal"?"传送 · 2":"圣泉治疗 · 2",!interactHint(s,focus),focus)}
              {button(
                "guard",
                "防御 · 2",
                !actor || actor.ap<2 || actor.guard || actor.id === 8 || !!actor.under,
              )}
              {button("end", "结束行动")}
              </div>
            </>
          )}
          </div>
          <div className="dock-note"><span>
            轮末中央金色区域人数占优得 1
            分。出生格禁止攻击，走出后再出手。远程直射受山地、石墙和敌军阻挡。机关须站在格上使用。
          </span>
          <small>
            固定阵容 · 二级核心技能练习
            <br />
            不消耗金币，不计正式战绩。
            {solo
              ? "本机自动保存，重新进入可继续。"
              : "退出页面后可从世界继续。"}
          </small></div>
        </article>
      </div>
      <footer className="battle-credits"><a href="/art/openciv/CREDITS.txt" target="_blank" rel="noreferrer">像素素材署名 · OpenCiv CC BY 4.0</a></footer>
      {detailed&&<div className="hero-overlay" role="presentation" onClick={()=>setDetail(null)}>
        <article role="dialog" aria-modal="true" aria-label="英雄详情" onClick={e=>e.stopPropagation()}>
          <button autoFocus onClick={()=>setDetail(null)}>关闭 ×</button>
          <div className="detail-portrait"><img className="pixel-art" src={heroImage(detailed.id)} alt=""/><h2 style={{color:team[detailed.side]}}>{roster[detailed.id].name}</h2></div>
          <div className="hero-detail-grid">
            <p>生命 <b>{detailed.hp}/{roster[detailed.id].hp}</b></p><p>物理攻击 <b>{roster[detailed.id].atk}</b></p>
            <p>法术攻击 <b>{roster[detailed.id].matk}</b></p><p>物理防御 <b>{roster[detailed.id].def}</b></p>
            <p>法术防御 <b>{roster[detailed.id].mdef}</b></p><p>速度 <b>{roster[detailed.id].spd}</b></p>
            <p>移动 <b>{roster[detailed.id].mov}</b></p><p>射程 <b>{roster[detailed.id].rng}</b></p>
            <p>视野 <b>{roster[detailed.id].vis}</b></p><p>AP <b>{detailed.ap}</b></p>
          </div>
          {detailed.id!==8&&<div className="ability"><b>{(roster[detailed.id] as any).core}</b><p>{help[detailed.id]}</p><small>{costs[detailed.id]} AP · 冷却 {detailed.cd||0}</small></div>}
          <p>{statuses(detailed)}</p>
        </article>
      </div>}
    </main>
  );
}

