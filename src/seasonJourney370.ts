import {eligibleRoster,type Season,type Outcome,type Format} from "./season.js";
import {experienceProgress} from "./experience352.js";
export type JourneyTarget="recruit"|"permanent"|"season"|"formal"|"review"|"formalReview"|"identity"|"trade"|"warehouse"|"careerTrial"|"careerPermanent";
type Step={id:string;label:string;status:"done"|"current"|"waiting"|"locked";detail:string};
export type Journey370={number:number;mode:"trial"|"permanent";players:number;owned:number;signed:number;completed:number|null;points:number|null;champion:Outcome|null;deadline:number|null;next:{title:string;detail:string;target:JourneyTarget|null};steps:Step[];fixtures:{id:number;format:Format;extra:boolean;result?:Outcome;active:boolean}[];experienceReady:number|null;formalLocked:boolean};
export function seasonJourney370(s:Season|null|undefined,side:0|1,players:number,mode:Journey370["mode"],formalEnabled:boolean):Journey370{
 const r=s?.recruit,owned=(r?.signed??[]).filter(h=>h.owner===side),signed=r?.signed.length??0,eligible=eligibleRoster(r??null);
 const permanent=mode==="permanent",locked=permanent&&!formalEnabled,recruit:JourneyTarget=permanent?"permanent":"recruit",season:JourneyTarget=permanent?"formal":"season";
 const fixtures=locked?[]:(s?.fixtures??[]).map(f=>({id:f.id,format:f.format,extra:f.extra,...(f.result===undefined?{}:{result:f.result}),active:s?.current?.fixture===f.id}));
 const complete=fixtures.filter(f=>!f.extra&&f.result!==undefined).length,champion=locked?null:s?.champion??null,first=fixtures.find(f=>f.result===undefined),current=locked?null:s?.current;
 const opening=!!s?.openReady?.[side],started=fixtures.length>0;
 let next:Journey370["next"],deadline:number|null=null;
 if(players<2)next={title:"等待好友加入",detail:"邀请另一位经理加入同一世界后，才可开始共同选秀。",target:null};
 else if(!r)next={title:s?.ready?.[side]?"等待另一位经理确认选秀":"确认开始选秀",detail:"双方确认后开启12名唯一英雄选秀。",target:recruit};
 else if(r.phase==="draft"){
  const a=r.auction;
  if(a){deadline=a.deadline;const waiting=a.passed.includes(side)||a.leader===side;next={title:waiting?"等待对方竞价决定":"处理当前英雄竞价",detail:waiting?"你的报价或退出已记录；进入选秀可查看最新状态。":"查看公开报价，按现有资金和阵容限制决定出价或退出。",target:recruit};}
  else{deadline=r.deadline;next={title:r.nominee===side?"轮到你提名英雄":"等待对方提名",detail:"进入选秀查看可提名英雄和剩余阵容名额。",target:recruit};}
 }else if(!eligible)next={title:"检查英雄阵容",detail:"开赛须完成12位英雄签约，每队5–7名。",target:recruit};
 else if(locked)next={title:"管理永久英雄",detail:"永久签约、培养及仓库可使用，正式赛事暂未解锁；测试成绩不计入永久资产。",target:"permanent"};
 else if(current){
  const phase=current.phase,ready=phase==="ban"?!!current.bans[side]:phase==="lineup"?!!current.lineups[side]:phase==="deploy"?!!current.deploy[side]:false;
  const label={ban:"秘密禁图",lineup:"锁定首发与替补",deploy:"确认出生位置",battle:"返回真人战场"}[phase];
  next={title:ready?"等待对手 · "+label:label,detail:"第 "+current.fixture+" 场 · "+(first?first.format+"V"+first.format:"当前赛事")+(ready?" · 己方已提交":""),target:season};
 }else if(champion!==null)next={title:opening?"等待对方确认下一赛季":"赛季已归档，准备下一季",detail:champion===0?"本季并列冠军。":champion===side+1?"本俱乐部夺冠。":"本季已完成，可前往荣誉殿堂或开启下季。",target:season};
 else if(first)next={title:first.extra?"准备决胜加赛":"准备下一场比赛",detail:"第 "+first.id+" 场 · "+first.format+"V"+first.format,target:season};
 else next={title:opening?"等待另一位经理确认开季":"确认开启赛季",detail:"双方确认后发布10场常规赛赛程。",target:season};
 const status=(done:boolean,active:boolean):Step["status"]=>done?"done":active?"current":"waiting";
 const steps:Step[]=[
  {id:"members",label:"两位经理到位",status:status(players===2,players<2),detail:players+"/2"},
  {id:"draft",label:"英雄选秀",status:status(eligible,players===2),detail:signed+"/12 · 己方 "+owned.length+"/7"},
  {id:"start",label:"双方确认开季",status:locked?"locked":status(started,eligible),detail:locked?"正式未开放":started?"赛程已发布":opening?"己方已确认":"尚未确认"},
  {id:"games",label:"常规赛",status:locked?"locked":status(complete===10,started),detail:locked?"正式未开放":complete+"/10"},
  {id:"archive",label:"赛季归档",status:locked?"locked":status(champion!==null,complete===10),detail:locked?"正式未开放":champion!==null?"已归档":complete===10?"等待决胜结果":"赛季结束后归档"}
 ];
 return {number:locked?1:s?.number??1,mode,players,owned:owned.length,signed,completed:locked?null:complete,points:locked?null:s?.points[side]??0,champion,deadline,next,steps,fixtures,experienceReady:permanent?owned.filter(h=>{const p=experienceProgress(h);return p.maxLevel>p.level}).length:null,formalLocked:locked};
}
