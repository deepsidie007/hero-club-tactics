import React, { useState, useEffect } from "react";
import { equipment, map } from "./catalog";
import { botStep, resume, saveKey } from "./solo";
import { roster, distance, fresh, play, view, help, cds, costs } from "./hex";
const colors: Record<string, string> = {
  平原: "#415b52",
  森林: "#196648",
  桥梁: "#956736",
  深水: "#173651",
  山地: "#695951",
};
const team = ["", "#68c7ff", "#ff9084"];
const names = ["铁", "骨", "风", "星", "岩", "血", "叶", "澜", "狼"];
export function Book() {
  const [slot, set] = useState("武器");
  return (
    <details className="book">
      <summary>战术图鉴　8 位英雄 · 72 件装备</summary>
      <p>V3.3.1 · 练习局已开放二级核心技能。分支与装备仅供预览。</p>
      <section>
        {roster.slice(0, 8).map(
          (h) =>
            "core" in h && (
              <article key={h.id}>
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
  const solo = world.solo === true;
  const [local, save] = useState(() => (solo ? resume() : null));
  const [noSave, warn] = useState(false);
  const [remote, set] = useState<any>(null),
    [err, error] = useState(""),
    [busy, lock] = useState(false),
    [focus, pick] = useState(-1);
  const s = local ? view(local.battle, local.side) : remote;
  const path = "worlds/" + world.id + "/practice";
  function update(next: any) {
    if (next)
      set((old: any) => (old && old.version > next.version ? old : next));
  }
  async function act(action: string, target?: number) {
    if (local) {
      error("");
      try {
        const battle =
          action === "again"
            ? fresh()
            : play(local.battle, local.side, action, target ?? -1);
        save({ ...local, battle });
        pick(-1);
      } catch {
        error("无法行动，请检查剩余点数、距离、占格与射线。");
      }
      return;
    }
    if (busy) return;
    lock(true);
    error("");
    try {
      update(await api(path, { action, target, version: s?.version }));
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
      local.battle.winner ||
      view(local.battle, local.side).turn === local.side
    )
      return;
    const timer = setTimeout(
      () => save({ ...local, battle: botStep(local.battle) }),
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
          <button
            onClick={() => {
              if (confirm("清除当前单人练习进度，重新开局？")) act("again");
            }}
          >
            重新开局
          </button>
          <button
            onClick={() => {
              if (confirm("换边将开始新的单人练习，是否继续？")) {
                save({ side: 3 - local.side, battle: fresh() });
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
            !map.tiles[u.pos].spawn &&
            distance(actor.pos, u.pos) <= 3,
        )
      : [];
  const offensive = id === 1 || id === 6;
  const disabled =
    !actor ||
    actor.cd > 0 ||
    actor.ap < costs[id] ||
    !!actor.under ||
    (offensive &&
      (actor.hit || actor.protection || !!map.tiles[actor.pos].spawn));

  const selected = unit(focus),
    cell = map.tiles[focus];
  const button = (a: string, t: string, off = false, k?: number) => (
    <button disabled={busy || !mine || off} onClick={() => act(a, k)}>
      {t}
    </button>
  );
  return (
    <main className="drill">
      {top}
      <p>
        <small>
          双河平原 / {solo ? "单人对电脑" : "练习战"}　·　第 {s.round}{" "}
          轮　·　先得 12 分
        </small>
      </p>
      <div className="arena">
        <div>
          <h2>
            <span style={{ color: team[1] }}>蓝方 {s.score[0]}</span>　∶　
            <span style={{ color: team[2] }}>{s.score[1]} 红方</span>
          </h2>
          <svg viewBox="-320 -350 640 700" aria-label="双河平原六边格">
            {map.tiles.map((z, k) => {
              const u = unit(k),
                active = actor?.pos === k,
                adj = mine && actor && distance(k, actor.pos) === 1;
              const color = u
                ? team[u.side]
                : z.spawn
                  ? team[z.spawn === "blue" ? 1 : 2]
                  : "#fff";
              return (
                <g
                  key={k}
                  transform={`translate(${45 * z.q} ${51.96 * (z.r + z.q / 2)})`}
                  onClick={() => pick(k)}
                  style={{ cursor: "pointer" }}
                >
                  <title>
                    {z.terrain} ({z.q},{z.r}) {u && roster[u.id].name}
                  </title>
                  <polygon
                    points="29,0 14.5,25 -14.5,25 -29,0 -14.5,-25 14.5,-25"
                    fill={
                      s.scan?.includes(k)
                        ? "#237483"
                        : z.zone
                          ? "#927430"
                          : colors[z.terrain]
                    }
                    stroke={
                      focus === k
                        ? "white"
                        : active
                          ? "#ffd05a"
                          : z.spawn
                            ? color
                            : adj && z.ap
                              ? "#9db6aa"
                              : "#19292b"
                    }
                    strokeWidth={focus === k || active ? 4 : 1.6}
                  />
                  {u ? (
                    <>
                      <circle r="18" fill={color} />
                      <text
                        y="7"
                        textAnchor="middle"
                        fontSize="21"
                        fontWeight="bold"
                      >
                        {names[u.id]}
                      </text>
                      <rect x="-17" y="19" width="34" height="4" fill="#222" />
                      <rect
                        x="-17"
                        y="19"
                        width={(34 * u.hp) / roster[u.id].hp}
                        height="4"
                        fill={color}
                      />
                    </>
                  ) : (
                    <text
                      textAnchor="middle"
                      y="6"
                      fontSize="17"
                      fill={color}
                      opacity=".8"
                    >
                      {hole(k)
                        ? hole(k).done
                          ? "洞"
                          : "建"
                        : z.spawn
                          ? "营"
                          : z.zone
                            ? "✦"
                            : (
                                {
                                  森林: "林",
                                  山地: "山",
                                  桥梁: "桥",
                                  深水: "≈",
                                } as any
                              )[z.terrain]}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
        <article>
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
            <p>
              {roster[actor.id].name}　HP {actor.hp}
              <br />
              AP {actor.ap}　剩余移动 {actor.moves}　
              {actor.hit ? "已攻击" : "未攻击"}
              {actor.protection ? " · 保护中" : ""}
              <br />
              <small>{statuses(actor)}</small>
            </p>
          )}
          {mine && actor && id < 8 && (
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
                  disabled || (id === 0 ? !mask : id !== 5 && focus < 0),
                  id === 0 ? mask : focus,
                )}
              {id === 3 && button("push", "斥力", disabled)}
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
          {s.winner ? (
            <button onClick={() => act("again")}>再开一局</button>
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
                {selected &&
                  roster[selected.id].name +
                    " · HP " +
                    selected.hp +
                    (selected.protection ? " · 保护中" : "") +
                    " " +
                    statuses(selected)}
                {hole(focus) && " 洞口 HP " + hole(focus).hp}
              </p>
              {button(
                "move",
                "移动",
                !cell?.ap ||
                  !!selected ||
                  !!actor?.under ||
                  !!hole(focus) ||
                  !actor ||
                  distance(actor.pos, focus) !== 1 ||
                  actor.moves < 1,
                focus,
              )}
              {button(
                "attack",
                "普攻 · 2",
                (!selected && !hole(focus)) ||
                  !!actor?.under ||
                  selected?.side === s.side ||
                  actor?.hit ||
                  actor?.protection ||
                  !!map.tiles[actor?.pos]?.spawn,
                focus,
              )}
              {button(
                "guard",
                "防御 · 2",
                actor?.guard || actor?.id === 8 || !!actor?.under,
              )}
              {button("end", "结束行动")}
              <hr />
              <p>替补席</p>
              {s.bench.map((v: any) => (
                <div key={v.id}>
                  {roster[v.id].name}　
                  {v.hp ? "HP " + v.hp : "等待 " + (v.ready - s.round) + " 轮"}
                  {mine &&
                    v.hp > 0 &&
                    map.tiles[actor.pos].spawn &&
                    button("swap", "换入 · 3", v.ready > s.round, v.id)}
                </div>
              ))}
            </>
          )}
          <p>
            轮末中央金色区域人数占优得 1
            分。出生格禁止攻击，走出后再出手。远程直射受山地和敌军阻挡。
          </p>
          <small>
            固定阵容 · 二级核心技能练习
            <br />
            不消耗金币，不计正式战绩。
            {solo
              ? "本机自动保存，重新进入可继续。"
              : "退出页面后可从世界继续。"}
          </small>
        </article>
      </div>
    </main>
  );
}
