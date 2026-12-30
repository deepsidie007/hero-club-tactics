import {HeroTreeCatalog} from "./HeroTree";
import {HttpError} from "./battleSync356";
import LobbyHall from "./LobbyHall";
import "./campus333.css";
import "./gallery331.css";
import "./art378.css";
import { Book, Practice } from "./Practice";
import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {ClubIcon,Crest,ClubWorldCard} from "./ClubVisual";
import "./style.css";
import "./club330.css";
import "./world335.css";
import "./lobby336.css";
import "./module337.css";
import "./hall338.css";
import "./lobby347.css";
const Director=React.lazy(()=>import("./Director383"));
const CareerCenter372=React.lazy(()=>import("./CareerCenter372"));
const SeasonDesk370=React.lazy(()=>import("./SeasonDesk370"));
const IdentityHall368=React.lazy(()=>import("./IdentityHall368"));
const ClubCampus=React.lazy(()=>import("./ClubCampus"));
const HeroGallery=React.lazy(()=>import("./HeroGallery"));
const BalanceLab=React.lazy(()=>import("./BalanceReview357"));
const SeasonScreen=React.lazy(()=>import("./SeasonScreen"));
const RecruitScreen=React.lazy(()=>import("./RecruitScreen"));
const EconomyScreen=React.lazy(()=>import("./EconomyScreen"));

async function api(path: string, data?: object) {
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),12000);
  try {
  const r = await fetch(
    "/api/" + path,
    data === undefined
      ? {signal:controller.signal,cache:"no-store"}
      : {
          signal:controller.signal,
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
  );
  const j = await r.json();
  if (!r.ok) throw new HttpError(r.status,j.error || "请求失败");
  return j;
  } finally {clearTimeout(timeout)}
}
function LobbyDockIcon({kind,fallback}:{kind:string;fallback:string}){
  return <img className="club-icon pixel-art" src={"/art/v347/dock-"+kind+".png"} alt="" aria-hidden="true" onError={e=>{const i=e.currentTarget;const old="/art/v330/"+fallback+".png";if(i.getAttribute("src")!==old)i.src=old}}/>;
}
function LobbyDialog({title,close,busy,children}:{title:string;close:()=>void;busy?:boolean;children:React.ReactNode}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const d=ref.current;d?.showModal();return()=>{d?.close()}},[]);
  return <dialog ref={ref} className="lobby-dialog336" aria-label={title} onCancel={e=>{e.preventDefault();if(!busy)close()}} onClick={e=>{if(e.target===e.currentTarget&&!busy)close()}}>
    <div className="lobby-dialog-inner336"><header><h2>{title}</h2><button aria-label="关闭弹窗" disabled={busy} onClick={close}>×</button></header><div className="lobby-dialog-content336">{children}</div></div>
  </dialog>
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
  const [archives,setArchives]=useState<any[]|null>(null),[restoreTarget,selectRestore]=useState<any>(null),[restoreName,RN]=useState("");
  const refreshArchives=async()=>setArchives(await api("worlds/archived"));
  const [selectedWorld,selectWorld]=useState(""),[setup,setSetup]=useState<"create"|"join"|"book"|null>(null);
  const activeWorld=worlds.find(w=>w.id===selectedWorld)??worlds[0];
  const showSetup=(kind:"create"|"join"|"book")=>{E("");Notice("");if(kind==="create"){N("");C("");S("")}if(kind==="join"){I("");C("")}setSetup(kind)};
  const closeSetup=()=>{if(!busy){setSetup(null);E("")}};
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
  const updateIdentity=(name:string,identity:any)=>{W(old=>old.map(w=>w.id===game?.id?{...w,club:name,identity}:w));open((g:any)=>g?{...g,club:name,identity,...(g.returnCampus?{returnCampus:{...g.returnCampus,club:name,identity}}:{})}:g)};
  const backFromModule=()=>{if(game?.returnRecruit)open(game.returnRecruit);else if(game?.returnDesk)open(game.returnDesk);else if(game?.returnCampus)open(game.returnCampus);else{open(null);run(refresh)}};
  if(game?.desk)return <SeasonDesk370 world={game} api={api} exit={backFromModule} navigate={target=>{
    const {desk,returnDesk,...world}=game,base={...world,returnDesk:game};
    if(target==="careerTrial"||target==="careerPermanent")open({...base,careerCenter:true,careerMode:target==="careerPermanent"?"permanent":"trial"});
    else if(target==="identity")open({...base,identityHall:true});
    else if(target==="trade"||target==="warehouse")open({...base,economy:true,economyTab:target==="trade"?"交易市场":"我的仓库"});
    else if(target==="permanent")open({...base,recruit:true,seasonRecruit:true,formalSeason:true});
    else if(target==="recruit")open({...base,season:true,seasonRecruit:true});
    else open({...base,season:true,formalSeason:target==="formal"||target==="formalReview",seasonView:target==="review"||target==="formalReview"?"对局复盘":undefined});
  }}/>;
  if(game?.careerCenter)return <CareerCenter372 world={game} api={api} exit={backFromModule} mode={game.careerMode}/>;
  if(game?.identityHall)return <IdentityHall368 world={game} api={api} exit={backFromModule} onIdentity={updateIdentity}/>;
  if(game?.campus)return <ClubCampus world={game} api={api} exit={()=>{open(null);run(refresh)}} open={target=>{
    const {campus,...world}=game;const base={...world,returnCampus:game};
    if(target==="desk")open({...base,desk:true});
    else if(target==="career")open({...base,careerCenter:true,careerMode:"trial"});
    else if(target==="identity")open({...base,identityHall:true});
    else if(target==="ledger")open({...base,economy:true,economyTab:"资金流水"});
    else if(target==="trade"||target==="warehouse")open({...base,economy:true,economyTab:target==="trade"?"交易市场":"我的仓库"});
    else if(target==="forge")open({...base,economy:true,economyTab:"锻造工坊"});
    else if(target==="recruit")open({...base,season:true,seasonRecruit:true});
    else if(target==="permanent")open({...base,recruit:true,seasonRecruit:true,formalSeason:true});
    else if(target==="tree")open({...base,heroTree:true});
    else if(target==="gallery")open({...base,heroGallery:true});
    else if(target==="formal")open({...base,season:true,formalSeason:true});
    else if(target==="season"||target==="review"||target==="formalReview")open({...base,season:true,formalSeason:target==="formalReview",seasonView:target==="season"?undefined:"对局复盘"});
  }}/>;
  if(game?.heroGallery)return <HeroGallery exit={backFromModule}/>;
  if(game?.heroTree)return <HeroTreeCatalog exit={backFromModule}/>;
  if(game?.balanceLab)return <BalanceLab exit={()=>open(null)}/>;
  if(game?.season)return <SeasonScreen world={game} api={api} exit={backFromModule}/>;
  if(game?.recruit)return <RecruitScreen world={game} api={api} exit={backFromModule} openTrade={from=>{const {recruit,seasonRecruit,formalSeason,...base}=game;open({...base,economy:true,economyTab:"交易市场",returnRecruit:{...game,recruitTab:from}})}} openWarehouse={()=>{const {recruit,seasonRecruit,formalSeason,...base}=game;open({...base,economy:true,economyTab:"我的仓库",returnRecruit:{...game,recruitTab:"已签约阵容"}})}}/>;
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
  const openSolo=()=>{history.replaceState(null,"","?solo=1");open(solo)};
  return (
    <main className="club-lobby lobby336 lobby347">
      <header className="club-topbar">
        <div className="club-brand"><Crest/><div><h1>双俱乐部英雄战棋</h1><small>V3.0.84　<a style={{color:"#eed291"}} href="?director=1">导演模式</a></small></div></div>
        {me&&<div className="club-manager"><span title={me}>经理：{me}</span><button disabled={busy} onClick={()=>run(async()=>{await api("auth/logout",{});setMe("");W([]);setArchives(null);selectRestore(null);S("");I("");selectWorld("");setSetup(null);Notice("")})}>退出登录</button></div>}
      </header>
      <div className="lobby-board336">
        <div className="lobby-scene336">
          <LobbyHall/>
          <div className="lobby-scene-caption336"><div><h2>俱乐部大厅</h2><p>招募英雄 · 组建战队 · 争夺赛季荣誉</p></div><button className="club-primary" onClick={openSolo}><ClubIcon kind="weapon"/>单人练习</button></div>
        </div>
        <div className="lobby-side336">
          {!ready?<p>读取存档中…</p>:!me?(
            <article className="club-login">
              <h2>俱乐部经理登录</h2>
              <form onSubmit={e=>{e.preventDefault();auth("login")}}>
                <label>账号<input autoComplete="username" value={username} onChange={e=>U(e.target.value)}/></label>
                <label>密码<input type="password" autoComplete="current-password" value={password} onChange={e=>P(e.target.value)}/></label>
                <button className="club-primary" disabled={busy}>登录</button>
                <button type="button" disabled={busy} onClick={()=>auth("register")}>注册新账号</button>
              </form>
              <p>账号3–24位字母数字下划线，密码至少10位。</p>
            </article>
          ):<>
            <div className="club-section-heading"><h2>我的游戏世界 <small>({worlds.length})</small></h2><div className="lobby-world-buttons336"><button disabled={busy} onClick={()=>run(refresh)}>刷新</button><button disabled={busy} onClick={()=>run(refreshArchives)}>封存世界</button></div></div>
            {worlds.length>0&&<label className="lobby-world-picker336"><span>选择世界</span><select aria-label="选择世界" value={activeWorld.id} disabled={busy} onChange={e=>{selectWorld(e.target.value);E("");Notice("")}}>{worlds.map(w=><option key={w.id} value={w.id}>{w.name} · {w.club}</option>)}</select></label>}
            <div className="lobby-world-detail336">{activeWorld?<ClubWorldCard key={activeWorld.id} world={activeWorld} open={open} busy={busy} onDelete={w=>{selectDelete(w);DN("");E("");Notice("")}}/>:<div className="lobby-empty336"><Crest/><h2>还没有游戏世界</h2><p>创建独立世界或加入好友。</p></div>}</div>
            <div className="lobby-world-buttons336"><button className="club-primary" disabled={busy} onClick={()=>showSetup("create")}>＋ 创建世界</button><button disabled={busy} onClick={()=>showSetup("join")}>加入好友世界</button></div>
          </>}
        </div>
      </div>
      <nav className="lobby-dock336" aria-label="游戏功能">
        <button onClick={()=>open({heroGallery:true})}><LobbyDockIcon kind="codex" fallback="book"/><span>英雄收藏馆</span></button>
        <button onClick={()=>open({heroTree:true})}><LobbyDockIcon kind="flag" fallback="flag"/><span>英雄科技树</span></button>
        <button onClick={()=>showSetup("book")}><LobbyDockIcon kind="helmet" fallback="helmet"/><span>战术图鉴</span></button>
        <button onClick={()=>open({balanceLab:true})}><LobbyDockIcon kind="balance" fallback="forge"/><span>平衡报告</span></button>
      </nav>
      {!setup&&!deleteTarget&&archives===null&&!restoreTarget&&(error||notice)&&<div className="lobby-toast336" role={error?"alert":"status"}><span>{error||notice}</span><button aria-label="关闭提示" onClick={()=>{E("");Notice("")}}>×</button></div>}
      {setup&&<LobbyDialog title={setup==="create"?"创建世界":setup==="join"?"加入好友世界":"战术图鉴"} close={closeSetup} busy={busy}>
        {setup==="book"?<Book initiallyOpen/>:setup==="create"&&created?<>
          <p role="status">世界已创建！请保存邀请码（仅创建时显示）。</p>
          <label>邀请码<input readOnly value={created} onFocus={e=>e.target.select()}/></label>
          <button className="club-primary" onClick={closeSetup}>完成</button>
        </>:<form onSubmit={e=>{e.preventDefault();run(async()=>{
          if(setup==="create"){const w=await api("worlds",{name,club});S(w.invite);selectWorld(w.id);await refresh()}
          else {const w=await api("worlds/join",{invite,club});selectWorld(w.id);I("");await refresh();setSetup(null);Notice("已加入好友世界")}
        })}}>
          {setup==="create"?<label>世界名称<input required maxLength={40} value={name} onChange={e=>N(e.target.value)}/></label>:<label>邀请码<input required value={invite} onChange={e=>I(e.target.value)}/></label>}
          <label>俱乐部名称<input required maxLength={40} value={club} onChange={e=>C(e.target.value)}/></label>
          <button className="club-primary" disabled={busy}>{setup==="create"?"创建独立世界":"加入世界"}</button>
        </form>}{error&&<p role="alert">{error}</p>}
      </LobbyDialog>}
      {archives!==null&&!restoreTarget&&<LobbyDialog title="封存世界" busy={busy} close={()=>{setArchives(null);E("")}}>
        <p>封存世界保留原有资产和战绩。恢复双人世界需两位经理分别确认（24小时内）。</p>
        {archives.length===0?<p>没有封存世界</p>:archives.map(w=><div className="archive-row369" key={w.id}><div><strong>{w.name}</strong><small>{w.club} · {w.players}/2 人 · {new Date(w.archivedAt).toLocaleString("zh-CN")}</small><small>{w.restoreMine?"已提交恢复申请":w.restoreOther?"另一位经理已申请恢复":"已封存"}</small></div><button disabled={busy} onClick={()=>{selectRestore(w);RN("");E("")}}>{w.restoreMine?"撤回申请":"申请恢复"}</button></div>)}
        {error&&<p role="alert">{error}</p>}
        <button disabled={busy} onClick={()=>run(refreshArchives)}>刷新封存列表</button>
      </LobbyDialog>}
      {restoreTarget&&<LobbyDialog title={restoreTarget.restoreMine?"撤回恢复申请":"恢复世界"} busy={busy} close={()=>{selectRestore(null);E("")}}>
        <p><strong>{restoreTarget.name}</strong> · {restoreTarget.players}/2 人</p>
        <p>{restoreTarget.restoreMine?"撤回后须重新确认方可恢复。":"恢复仅重新开放原世界，不重置资产、英雄、装备或赛季；服役中的竞价和交易仍按原有时间规则处理。"}</p>
        {!restoreTarget.restoreMine&&<label>输入完整世界名称确认<input aria-label="确认恢复世界名称" value={restoreName} onChange={e=>RN(e.target.value)} placeholder={restoreTarget.name}/></label>}
        {error&&<p role="alert">{error}</p>}
        <div className="lobby-delete-actions336"><button disabled={busy} onClick={()=>{selectRestore(null);E("")}}>返回</button><button className="club-primary" disabled={busy||(!restoreTarget.restoreMine&&restoreName!==restoreTarget.name)} onClick={()=>run(async()=>{
          const w=restoreTarget,res=await api("worlds/"+w.id+"/restore",{action:w.restoreMine?"cancel":"confirm",name:restoreName,players:w.players,revision:w.revision});
          selectRestore(null);RN("");await refreshArchives();await refresh();
          if(res.status==="restored"){selectWorld(w.id);setArchives(null);Notice("世界已恢复，原存档保留")}
        })}>{restoreTarget.restoreMine?"确认撤回":"确认恢复"}</button></div>
      </LobbyDialog>}
      {deleteTarget&&<LobbyDialog title={deleteTarget.deleteMine?"撤回删除申请":"删除世界"} close={()=>{if(!busy){selectDelete(null);E("")}}} busy={busy}>
        <p><strong>{deleteTarget.name}</strong> · {deleteTarget.players}/2 人</p>
        <p>{deleteTarget.deleteMine?"撤回后另一名经理不能仅凭自己的确认删除世界。":deleteTarget.players===2?"双方经理须在24小时内分别确认。删除后世界将从双方列表移除、禁止进入和使用邀请码，所有资产与存档保留封存。":"删除后世界将从列表移除、禁止进入和使用邀请码，资产与存档保留封存。可从封存世界恢复。"}</p>
        {!deleteTarget.deleteMine&&<label>请输入完整世界名称确认<input aria-label="确认世界名称" value={deleteName} onChange={e=>DN(e.target.value)} placeholder={deleteTarget.name}/></label>}
        {error&&<p role="alert">{error}</p>}
        <div className="lobby-delete-actions336"><button disabled={busy} onClick={()=>{selectDelete(null);E("")}}>取消</button><button className="world-delete-button335" disabled={busy||(!deleteTarget.deleteMine&&deleteName!==deleteTarget.name)} onClick={()=>run(async()=>{
          const w=deleteTarget;const result=await api("worlds/"+w.id+"/delete",{action:w.deleteMine?"cancel":"confirm",name:deleteName,players:w.players,revision:w.revision});
          selectDelete(null);DN("");S("");Notice(result.status==="deleted"?"世界已删除（存档封存）":result.status==="pending"?"已确认，等待另一位经理确认":"已撤回删除申请");await refresh();
        })}>{deleteTarget.deleteMine?"确认撤回":deleteTarget.players===2?"确认删除申请":"确认删除世界"}</button></div>
      </LobbyDialog>}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<React.Suspense fallback={<main className="lobby-shell336" role="status">正在加载…</main>}>{new URLSearchParams(location.search).get("director")==="1"?<Director/>:<App />}</React.Suspense>);
