import React,{useEffect,useRef,useState} from "react";
import type {releaseAudit374} from "./releaseAudit374";
type Audit=ReturnType<typeof releaseAudit374>;
const labels={pass:"通过",waiting:"待完成",warning:"注意",blocked:"需核对"};
export function ReleaseAudit374({world,api}:{world:string;api:(path:string)=>Promise<any>}){
 const [data,D]=useState<Audit|null>(null),[busy,B]=useState(false),[error,E]=useState("");
 const seq=useRef(0);
 useEffect(()=>{D(null);B(false);E("");return()=>{seq.current++}},[world]);
 async function check(){const ticket=++seq.current;B(true);E("");D(null);try{const result=await api("worlds/"+world+"/release-audit");if(ticket===seq.current)D(result)}catch(e){if(ticket===seq.current)E((e as Error).message)}finally{if(ticket===seq.current)B(false)}}
 return <section className="campus-panel333 release374"><h2>存档保障与开赛检查</h2><p>核对本世界永久存档。检查不会扣费、修改资产或开启比赛。</p><div className="recovery-status379" role="note"><b>独立备份：未核验</b><small>存档自检不等于数据库备份。世界误封存可通过世界列表恢复；数据库故障需管理员使用独立加密归档，在隔离数据库完成恢复核验。游戏内不开放覆盖存档操作。</small></div><button disabled={busy} onClick={check}>{busy?"核对中…":data?"重新检查":"检查存档与开赛条件"}</button>{error&&<p role="alert">检查失败：{error}</p>}{data&&<><p role="status"><b>{data.blocked?"发现需要核对的存档异常":data.canOpen?"通过当前开赛前检查":"存档检查通过，开赛条件待完成"}</b></p><ul>{data.checks.map(c=><li key={c.id}><div><b>{c.label}</b><span data-status={c.status}>{labels[c.status]}</span></div><small>{c.detail}</small></li>)}</ul><small>检查于 {new Date(data.asOf).toLocaleString("zh-CN")} · 不代表已授权正式开赛，也不等于数据库备份。</small></>}</section>;
}
