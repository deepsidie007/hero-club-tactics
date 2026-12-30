import React,{useRef,useState} from "react";
import type {releaseAudit374} from "./releaseAudit374";
import "./opening375.css";
type Audit=ReturnType<typeof releaseAudit374>;
export default function Opening375({world,data,api,act,busy}:{world:string;data:any;api:(path:string)=>Promise<any>;act:(action:string,body?:object)=>Promise<boolean>;busy:boolean}){
 const [open,O]=useState(false),[audit,A]=useState<Audit|null>(null),[checked,C]=useState(false),[loading,L]=useState(false),[error,E]=useState("");
 const [revision,V]=useState<number|null>(null);
 const seq=useRef(0), own=!!data.openReady[data.side],other=!!data.openReady[1-data.side];
 const current=revision===data.version, next=data.champion===null?data.number:data.number+1;
 async function check(){const id=++seq.current;O(true);A(null);C(false);L(true);E("");V(data.version);try{const result=await api("worlds/"+world+"/release-audit");if(id===seq.current)A(result)}catch(e){if(id===seq.current)E((e as Error).message)}finally{if(id===seq.current)L(false)}}
 function close(){seq.current++;O(false);L(false);C(false)}
 async function submit(){if(!checked||!audit?.canOpen||!current||own||busy)return;const ok=await act("openSeason",{confirm:true});if(ok)close();else{A(null);C(false);E("确认未完成，请重新检查赛事状态。")}}
 return <div className="opening375">
 <div className="opening-status375"><span>我的俱乐部 <b>{own?"已确认":"待确认"}</b></span><span>对方俱乐部 <b>{other?"已确认":"待确认"}</b></span></div>
 {own?<><p>等待对方确认。开赛前可以撤回自己的确认。</p><button disabled={busy} onClick={()=>act("cancelOpenSeason")}>撤回开赛确认</button></>:<button disabled={busy||!data.eligible} onClick={check}>检查并确认开启赛季</button>}
 {open&&!own&&<div className="growth-backdrop opening-backdrop375"><section className="growth-modal opening-modal375" role="dialog" aria-modal="true" aria-labelledby="opening375-title">
 <header><h2 id="opening375-title">正式赛季 {next} · 开赛确认</h2><button disabled={busy} onClick={close}>关闭</button></header>
 <p>双方均确认后，服务器公布10场正式赛程。正式赛事将使用永久俱乐部资产，记录比赛结果及英雄履历。检查与单方确认本身不会扣除经营金币。</p>
 {loading&&<p role="status">正在检查永久存档…</p>}
 {error&&<p role="alert">{error}</p>}
 {audit&&<ul>{audit.checks.map(c=><li key={c.id}><span>{c.label}</span><b data-status={c.status}>{({pass:"通过",waiting:"待完成",warning:"注意",blocked:"需核对"})[c.status]}</b><small>{c.detail}</small></li>)}</ul>}
 {!current&&audit&&<p role="alert">赛事状态已更新，请重新检查。</p>}
 <p><small>此检查不等于数据库备份。开赛时服务器会再次核对永久存档。</small></p>
 <label className="opening-check375"><input type="checkbox" checked={checked} disabled={!audit?.canOpen||!current||loading||busy} onChange={e=>C(e.target.checked)}/> 我确认使用永久资产参加本赛季，并了解双方确认后赛程正式生效。</label>
 <footer><button disabled={loading||busy} onClick={check}>重新检查</button><button disabled={!checked||!audit?.canOpen||!current||loading||busy} onClick={submit}>{busy?"提交中…":"确认开启正式赛季"}</button></footer>
 </section></div>}
 </div>
}
