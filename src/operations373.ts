// UI and read-only club operations; never submits actions or exposes secret opponent selections.
import {seasonJourney370,type JourneyTarget} from "./seasonJourney370.js";
import type {Season,Format} from "./season.js";
import {experienceProgress} from "./experience352.js";
import {mapDef,type MapId} from "./mapFeatures.js";
type Side=0|1;
export type Todo373={id:string;mode:"trial"|"permanent";title:string;detail:string;status:"action"|"waiting"|"info";target:JourneyTarget|null;deadline?:number};
export function clubTodos373(input:{trial?:Season|null;permanent?:Season|null;side:Side;players:number;formalEnabled:boolean;incoming?:number;incomingDeadline?:number|null;unbound?:number}){
 const {side,players,formalEnabled}=input,tasks:Todo373[]=[];
 if(players<2)tasks.push({id:"invite",mode:"trial",title:"等待好友加入",detail:"回到大厅查看世界邀请码；两位经理到齐后才能进行选秀。",status:"waiting",target:null});
 else for(const mode of ["trial","permanent"] as const){
  const s=input[mode],j=seasonJourney370(s,side,players,mode,formalEnabled),r=s?.recruit,locked=mode==="permanent"&&!formalEnabled;
  let waiting=false;
  if(!r)waiting=!!s?.ready[side];
  else if(r.phase==="draft")waiting=r.auction?!!r.auction.passed.includes(side)||r.auction.leader===side:r.nominee!==side;
  else if(!locked&&s?.current){const p=s.current;waiting=p.phase==="ban"?!!p.bans[side]:p.phase==="lineup"?!!p.lineups[side]:p.phase==="deploy"?!!p.deploy[side]:p.battle?.units[p.battle.order[0]]?.side===2-side;}
  else if(!locked)waiting=!!s?.openReady[side]&&(!s.fixtures.length||s.champion!==null);
  // Gate hides unfinished formal match info; management remains available.
  tasks.push({id:mode+"-next",mode,title:j.next.title,detail:j.next.detail,status:locked&&r?.phase==="management"?"info":waiting?"waiting":"action",target:j.next.target,...(j.deadline===null?{}:{deadline:j.deadline})});
  if(!locked&&s){const all=[...(s.archive??[]).flatMap(a=>a.fixtures.map(f=>({season:a.number,f}))),...s.fixtures.map(f=>({season:s.number,f}))].filter(x=>x.f.result!==undefined).sort((a,b)=>b.season-a.season||b.f.id-a.f.id);const recent=all[0];
   if(recent)tasks.push({id:mode+"-result",mode,title:"最近一场已结算",detail:"第 "+recent.season+" 季 · 第 "+recent.f.id+" 场 · "+(recent.f.result===0?"平局":recent.f.result===side+1?"己方获胜":"对方获胜"),status:"info",target:mode==="trial"?"review":"formalReview"});
  }
 }
 if((input.incoming??0)>0)tasks.push({id:"deals",mode:"permanent",title:input.incoming+" 笔组合交易待回应",detail:"查看收到的有效报价，是否接受由你决定。",status:"action",target:"trade",...(input.incomingDeadline?{deadline:input.incomingDeadline}:{})});
 const xp=(input.permanent?.recruit?.signed??[]).filter(h=>h.owner===side&&experienceProgress(h).maxLevel>h.build.level).length;
 if(xp)tasks.push({id:"xp",mode:"permanent",title:xp+" 名英雄经验达到升级要求",detail:"前往培养管理核对实际金币、限制和等级；不会自动升级。",status:"action",target:"permanent"});
 if((input.unbound??0)>0)tasks.push({id:"gear",mode:"permanent",title:input.unbound+" 件自有装备尚未绑定英雄",detail:"查看仓库及装备状态，部分装备可能挂牌或冻结。",status:"info",target:"warehouse"});
 const priority={action:0,waiting:1,info:2};return tasks.sort((a,b)=>priority[a.status]-priority[b.status]);
}
export function preparationStatus373(d:{side:Side;openReady?:boolean[];ready?:boolean[];eligible?:boolean;fixtures?:unknown[];champion?:number|null;current?:{phase:string;banReady?:boolean[];lineupReady?:boolean[];deployReady?:boolean[];battle?:{turn?:number}}|null}){
 const p=d.current,side=d.side;let label:string,ready:boolean[]|undefined,detail:string;
 if(p?.phase==="battle"){const turn=p.battle?.turn;return {label:"比赛进行中",local:turn===side+1?"轮到你行动":turn===2-side?"等待对手行动":"进入战场确认状态",remote:"真人对战",detail:"双方可重新进入原战场；断线不会自动判负。",kind:turn===side+1?"action":"waiting"} as const;}
 if(p?.phase==="ban"){label="秘密禁图";ready=p.banReady;detail="双方锁定后才公布地图。";}
 else if(p?.phase==="lineup"){label="秘密阵容";ready=p.lineupReady;detail="锁定后不可修改；双方锁定前不会展示对手阵容。";}
 else if(p?.phase==="deploy"){label="秘密部署";ready=p.deployReady;detail="双方确认出生格后进入战场；对手部署保持隐藏。";}
 else if(d.eligible&&(!d.fixtures?.length||d.champion!==null)){label="双方开季确认";ready=d.openReady;detail="双方确认才公布新赛季赛程。";}
 else if(!d.eligible){label="选秀与签约";ready=d.ready;detail="完成12名英雄签约后才能开季。";}
 else return null;
 const own=!!ready?.[side],other=!!ready?.[1-side];
 return {label,local:own?"己方已确认":"等待己方确认",remote:other?"对方已确认":"等待对方确认",detail:own&&!other?detail+" 可离开并稍后返回，不会自动判负。":detail,kind:own?"waiting":"action"} as const;
}
export function changeLineup373(starters:number[],bench:number[],id:number,where:"starter"|"bench",format:Format){
 if(!Number.isInteger(id)||id<0||id===8||id>12||format===1&&where==="bench")return {starters,bench};
 const source=where==="starter"?starters:bench,max=where==="starter"?format:2;
 if(source.includes(id))return where==="starter"?{starters:starters.filter(n=>n!==id),bench}:{starters,bench:bench.filter(n=>n!==id)};
 if(source.length>=max)return {starters,bench}; // Full destination must not silently remove the hero from the other list.
 return where==="starter"?{starters:[...starters,id],bench:bench.filter(n=>n!==id)}:{starters:starters.filter(n=>n!==id),bench:[...bench,id]};
}
export function deploymentChoice373(positions:(number|undefined)[],index:number,value:string,map:MapId,side:Side,format:Format){
 const next=Array.from({length:format},(_,i)=>positions[i]);
 if(index<0||index>=format)return next;
 const cell=value===""?undefined:Number(value),tile=cell===undefined?undefined:mapDef(map).tiles[cell];
 if(cell!==undefined&&(!Number.isInteger(cell)||!tile?.ap||tile.spawn!==(side===0?"blue":"red")||next.some((v,i)=>i!==index&&v===cell)))return next;
 next[index]=cell;return next;
}
export function deploymentValid373(positions:(number|undefined)[],map:MapId,side:Side,format:Format){
 return positions.length===format&&Array.from({length:format},(_,i)=>positions[i]).every((cell,i)=>cell!==undefined&&Number.isInteger(cell)&&!!mapDef(map).tiles[cell]?.ap&&mapDef(map).tiles[cell]?.spawn===(side===0?"blue":"red")&&positions.indexOf(cell)===i);
}
