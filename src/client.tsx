import ClubCampus from "./ClubCampus";
import "./campus333.css";
import HeroGallery from "./HeroGallery";
import "./gallery331.css";
import {HeroTreeCatalog} from "./HeroTree";
import BalanceLab from "./BalanceLab";
import SeasonScreen from "./SeasonScreen";
import RecruitScreen from "./RecruitScreen";
import EconomyScreen from "./EconomyScreen";
import { Book, Practice } from "./Practice";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {ClubIcon,Crest,ClubWorldCard,clubArt} from "./ClubVisual";
import "./style.css";
import "./club330.css";
import "./world335.css";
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
  const [deleteTarget,selectDelete]=useState<any>(null),[deleteName,DN]=useState(""),[notice,Notice]=useState("");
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
  const backFromModule=()=>{if(game?.returnCampus)open(game.returnCampus);else{open(null);run(refresh)}};
  if(game?.campus)return <ClubCampus world={game} api={api} exit={()=>{open(null);run(refresh)}} open={target=>{
    const {campus,...world}=game;const base={...world,returnCampus:game};
    if(target==="ledger")open({...base,economy:true,economyTab:"资金流水"});
    else if(target==="forge")open({...base,economy:true,economyTab:"锻造工坊"});
    else if(target==="recruit")open({...base,season:true,seasonRecruit:true});
    else if(target==="tree")open({...base,heroTree:true});
    else if(target==="gallery")open({...base,heroGallery:true});
    else if(target==="formal")open({...base,season:true,formalSeason:true});
    else if(target==="season")open({...base,season:true});
  }}/>;
  if(game?.heroGallery)return <HeroGallery exit={backFromModule}/>;
  if(game?.heroTree)return <HeroTreeCatalog exit={backFromModule}/>;
  if(game?.balanceLab)return <BalanceLab exit={()=>open(null)}/>;
  if(game?.season)return <SeasonScreen world={game} api={api} exit={backFromModule}/>;
  if(game?.recruit)return <RecruitScreen world={game} api={api} exit={()=>{open(null);run(refresh)}}/>;
  if(game?.economy)return <EconomyScreen world={game} api={api} exit={backFromModule}/>;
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
  const lobbyIntro=<React.Fragment>
      <div className="club-welcome">
        <div className="club-hall-illustration"><img src={clubArt+"club-hall.png"} alt="像素风俱乐部大厅，英雄与旗帜分列战术桌两侧"/></div>
        <div className="club-welcome-copy"><small>俱乐部大厅</small><h2>招募英雄。组建战队。</h2><p>培养、签约、转会，在六边形战场争夺赛季荣誉。</p><button className="club-primary" onClick={()=>{history.replaceState(null,"","?solo=1");open(solo)}}><ClubIcon kind="weapon"/>进入单人练习 →</button><small>免登录 · 进度保存在本浏览器</small></div>
      </div>
      <nav className="club-quick-nav" aria-label="游戏功能">
        <button onClick={()=>open({heroGallery:true})}><ClubIcon kind="book"/><span><strong>进入英雄收藏馆 →</strong><small>12位英雄 · 动作、技能与角色详情</small></span></button>
        <button onClick={()=>open({heroTree:true})}><ClubIcon kind="book"/><span><strong>查看英雄科技树 →</strong><small>12位英雄 · 1–4级成长与6/8级天赋</small></span></button>
        <button onClick={()=>open({balanceLab:true})}><ClubIcon kind="forge"/><span><strong>查看平衡报告 →</strong><small>原版与候选数值独立对照</small></span></button>
      </nav>
  </React.Fragment>;
  return (
    <main className="club-lobby">
      <header className="club-topbar"><div className="club-brand"><Crest/><div><h1>双俱乐部英雄战棋</h1><small>HERO CLUB TACTICS · V3.0.35</small></div></div>{me&&<div className="club-manager"><span>经理：{me}</span><button disabled={busy} onClick={()=>run(async()=>{await api("auth/logout",{});setMe("");W([]);S("");I("")})}>退出登录</button></div>}</header>
      {!me&&lobbyIntro}
      {error && <p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
      {!ready ? (
        <p>读取存档中…</p>
      ) : !me ? (
        <article className="club-login">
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
          <div className="club-section-heading"><h2>我的游戏世界</h2><button disabled={busy} onClick={()=>run(refresh)}>刷新</button></div>
          {worlds.length?<section className="club-world-grid">{worlds.map(w=><ClubWorldCard key={w.id} world={w} open={open} busy={busy} onDelete={w=>{selectDelete(w);DN("");E("");Notice("")}}/>)}</section>:<p className="club-empty">还没有游戏世界，可创建独立世界或加入好友。</p>}
          {deleteTarget&&<div className="world-delete-backdrop335" onClick={()=>!busy&&selectDelete(null)}>
           <div className="world-delete-dialog335" role="dialog" aria-modal="true" aria-label="删除世界" onClick={e=>e.stopPropagation()}>
            <h2>{deleteTarget.deleteMine?"撤回删除申请":"删除世界"}</h2><p><strong>{deleteTarget.name}</strong> · {deleteTarget.players}/2 人</p>
            <p>{deleteTarget.deleteMine?"撤回后另一名经理不能仅凭自己的确认删除世界。":deleteTarget.players===2?"双方经理须在24小时内分别确认。删除后世界将从双方列表移除、禁止进入和使用邀请码，所有资产与存档保留封存。":"删除后世界将从列表移除、禁止进入和使用邀请码，资产与存档保留封存。当前没有自助恢复入口。"}</p>
            {!deleteTarget.deleteMine&&<label>请输入完整世界名称确认<input aria-label="确认世界名称" value={deleteName} onChange={e=>DN(e.target.value)} placeholder={deleteTarget.name}/></label>}
            {error&&<p role="alert">{error}</p>}
            <div><button disabled={busy} onClick={()=>selectDelete(null)}>取消</button><button className="world-delete-button335" disabled={busy||(!deleteTarget.deleteMine&&deleteName!==deleteTarget.name)} onClick={()=>run(async()=>{
             const w=deleteTarget;const result=await api("worlds/"+w.id+"/delete",{action:w.deleteMine?"cancel":"confirm",name:deleteName,players:w.players});
             selectDelete(null);DN("");S("");Notice(result.status==="deleted"?"世界已删除（存档封存）":result.status==="pending"?"已确认，等待另一位经理确认":"已撤回删除申请");await refresh();
            })}>{deleteTarget.deleteMine?"确认撤回":deleteTarget.players===2?"确认删除申请":"确认删除世界"}</button></div>
           </div>
          </div>}
          {lobbyIntro}
          <section className="club-world-setup">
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
          <Book />
        </>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

