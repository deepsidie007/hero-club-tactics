import {HeroTreeCatalog} from "./HeroTree";
import BalanceLab from "./BalanceLab";
import SeasonScreen from "./SeasonScreen";
import RecruitScreen from "./RecruitScreen";
import EconomyScreen from "./EconomyScreen";
import { Book, Practice } from "./Practice";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
async function api(path: string, data?: object) {
  const r = await fetch(
    "/api/" + path,
    data === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
  );
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || "请求失败");
  return j;
}
function App() {
  const solo = { solo: true, club: "单人练习" };
  const [game, open] = useState<any>(
    new URLSearchParams(location.search).get("solo") === "1" ? solo : null,
  );
  const [me, setMe] = useState(""),
    [username, U] = useState(""),
    [password, P] = useState(""),
    [name, N] = useState(""),
    [club, C] = useState(""),
    [invite, I] = useState(""),
    [created, S] = useState(""),
    [worlds, W] = useState<any[]>([]),
    [error, E] = useState(""),
    [busy, B] = useState(false),
    [ready, R] = useState(false);
  const refresh = async () => W(await api("worlds"));
  useEffect(() => {
    api("me")
      .then(async (u) => {
        setMe(u.username);
        await refresh();
      })
      .catch(() => {})
      .finally(() => R(true));
  }, []);
  async function run(f: () => Promise<void>) {
    B(true);
    E("");
    try {
      await f();
    } catch (e) {
      E(e instanceof Error ? e.message : "请求失败");
    } finally {
      B(false);
    }
  }
  const auth = (mode: string) =>
    run(async () => {
      const u = await api("auth/" + mode, { username, password });
      setMe(u.username);
      P("");
      await refresh();
    });
  if(game?.heroTree)return <HeroTreeCatalog exit={()=>open(null)}/>;
  if(game?.balanceLab)return <BalanceLab exit={()=>open(null)}/>;
  if(game?.season)return <SeasonScreen world={game} api={api} exit={()=>{open(null);run(refresh)}}/>;
  if(game?.recruit)return <RecruitScreen world={game} api={api} exit={()=>{open(null);run(refresh)}}/>;
  if(game?.economy)return <EconomyScreen world={game} api={api} exit={()=>{open(null);run(refresh)}}/>;
  if (game)
    return (
      <Practice
        world={game}
        api={api}
        exit={() => {
          if (game.solo) history.replaceState(null, "", location.pathname);
          open(null);
        }}
      />
    );
  return (
    <main>
      <small>HERO CLUB TACTICS · V3.0.27</small>
      <h1>双俱乐部英雄战棋</h1>
      <article className="solo">
        <div>
          <small>双河平原　/　3 对 3</small>
          <h2>单人测试练习</h2>
          <span>与电脑对战 · 免登录 · 进度保存在本浏览器</span>
        </div>
        <button
          onClick={() => {
            history.replaceState(null, "", "?solo=1");
            open(solo);
          }}
        >
          进入单人练习 →
        </button>
      </article>
      <article className="solo"><div><h2>英雄平衡实验室</h2><span>12英雄对照测试 · 候选数值与原版分离</span></div><button onClick={()=>open({balanceLab:true})}>查看平衡报告 →</button></article>
      <article className="solo"><div><h2>英雄科技树</h2><span>12名英雄 · 查看1–4级成长与6/8级天赋</span></div><button onClick={()=>open({heroTree:true})}>查看英雄科技树 →</button></article>
      {error && <p role="alert">{error}</p>}
      {!ready ? (
        <p>读取存档中…</p>
      ) : !me ? (
        <article>
          <h2>俱乐部经理登录</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              auth("login");
            }}
          >
            <label>
              账号
              <input
                autoComplete="username"
                value={username}
                onChange={(e) => U(e.target.value)}
              />
            </label>
            <label>
              密码
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => P(e.target.value)}
              />
            </label>
            <button disabled={busy}>登录</button>
            <button
              type="button"
              disabled={busy}
              onClick={() => auth("register")}
            >
              注册新账号
            </button>
          </form>
          <p>账号3–24位字母数字下划线，密码至少10位。</p>
        </article>
      ) : (
        <>
          <p>
            经理：{me}{" "}
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api("auth/logout", {});
                  setMe("");
                  W([]);
                  S("");
                  I("");
                })
              }
            >
              退出登录
            </button>
          </p>
          <section>
            <article>
              <h2>创建世界</h2>
              <label>
                世界名称
                <input value={name} onChange={(e) => N(e.target.value)} />
              </label>
              <label>
                俱乐部名称
                <input value={club} onChange={(e) => C(e.target.value)} />
              </label>
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const w = await api("worlds", { name, club });
                    S(w.invite);
                    await refresh();
                  })
                }
              >
                创建独立世界
              </button>
              {created && (
                <p>
                  请保存邀请码（仅创建时显示）：
                  <input
                    readOnly
                    value={created}
                    onFocus={(e) => e.target.select()}
                  />
                </p>
              )}
            </article>
            <article>
              <h2>加入好友世界</h2>
              <label>
                邀请码
                <input value={invite} onChange={(e) => I(e.target.value)} />
              </label>
              <label>
                俱乐部名称
                <input value={club} onChange={(e) => C(e.target.value)} />
              </label>
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api("worlds/join", { invite, club });
                    I("");
                    await refresh();
                  })
                }
              >
                加入世界
              </button>
            </article>
          </section>
          <h2>
            我的游戏世界{" "}
            <button disabled={busy} onClick={() => run(refresh)}>
              刷新
            </button>
          </h2>
          <section>
            {worlds.map((w) => (
              <article key={w.id}>
                <h2>{w.name}</h2>
                <p>
                  {w.club} · 俱乐部 {w.slot === 1 ? "A" : "B"}
                </p>
                <p>
                  玩家 {w.players}/2 ·{" "}
                  {w.players === 2 ? "双方已加入" : "等待好友"}
                </p>
                <p>
                  运营资金 {w.operating} G · 选秀资金 {w.draft} G
                </p>
                <button onClick={()=>open({...w,economy:true})}>进入俱乐部 · 装备经营</button>
                <button onClick={()=>open({...w,season:true})}>赛事中心 · 12英雄测试</button><button onClick={()=>open({...w,season:true,formalSeason:true})}>正式赛事 · 验收候选</button>
                <button onClick={()=>open({...w,recruit:true})}>英雄选秀 · 独立测试</button>
                {w.players === 2 ? (
                  <button onClick={() => open(w)}>进入双河平原 · 练习战</button>
                ) : (
                  <small>满两人后可练习</small>
                )}
              </article>
            ))}
          </section>
          <Book />
        </>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

