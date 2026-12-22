import {blankPoints,validBuild,growthCosts,type HeroBuild,type Attribute,attributes} from "./growth.js";
import {validLoadout} from "./equipment.js";
export type Side=0|1;
export type Signed={id:number;owner:Side;price:number;build:HeroBuild;played:number;history:{side:Side;price:number;at:number}[]};
export type Auction={hero:number;leader:Side|null;high:number;passed:Side[];deadline:number};
export type Offer={id:string;hero:number;seller:Side;price:number;deadline:number;state:"open"|"sold"|"cancelled"|"expired"};
export type Recruit={size:number;min:number;max:number;draft:[number,number];cash:[number,number];signed:Signed[];attempts:number[];nominee:Side;skips:number;auction:Auction|null;deadline:number;phase:"draft"|"management";log:string[];offers:Offer[];version:number};
const day=86400000;
const other=(s:Side):Side=>s===0?1:0;
export const initialBuild=(id:number):HeroBuild=>({level:1,route:null,points:blankPoints(),...(id===1?{wolf:blankPoints()}:{})});
export function createRecruit(size:number,min:number,max:number,first:Side,now:number):Recruit{
 if(size<min*2||size>max*2)throw Error("英雄数量不能合法分配");
 return {size,min,max,draft:[600,600],cash:[500,500],signed:[],attempts:Array(size>8?size+1:size).fill(0),nominee:first,skips:0,auction:null,deadline:now+day,phase:"draft",log:[],offers:[],version:0};
}
export function feasible(counts:number[],balance:number[],remaining:number,min:number,max:number){
 for(let a=0;a<=remaining;a++){const b=remaining-a;if(counts[0]+a>=min&&counts[0]+a<=max&&counts[1]+b>=min&&counts[1]+b<=max&&balance[0]>=a*30&&balance[1]>=b*30)return true;}return false;
}
export const counts=(s:Recruit)=>[0,1].map(side=>s.signed.filter(h=>h.owner===side).length);
export const canWin=(s:Recruit,side:Side,price:number)=>{
 const n=counts(s),b=[...s.draft];n[side]++;b[side]-=price;
 return Number.isInteger(price)&&price>=30&&b[side]>=0&&feasible(n,b,s.size-s.signed.length-1,s.min,s.max);
};
export const recruitPool=(size:number)=>Array.from({length:size},(_,i)=>i<8?i:i+1);
export const availableHeroes=(s:Recruit)=>recruitPool(s.size).filter(i=>!s.signed.some(h=>h.id===i));
const eligible=(s:Recruit)=>{const remain=availableHeroes(s);const lowest=Math.min(...remain.map(i=>s.attempts[i]));return remain.filter(i=>s.attempts[i]===lowest)};
function nominate(s:Recruit,id:number,now:number){
 if(!eligible(s).includes(id))throw Error("该英雄不可提名，需先完成本轮其余英雄");
 s.auction={hero:id,leader:null,high:0,passed:[],deadline:now+day};s.skips=0;s.log.push("提名英雄 #"+id);
}
function finish(s:Recruit,now:number){
 const a=s.auction!;let winner=a.leader,price=a.high;
 if(winner===null){s.attempts[a.hero]++;if(s.attempts[a.hero]>=2){
  const n=counts(s),order:Side[]=n[0]===n[1]?[s.nominee,other(s.nominee)]:n[0]<n[1]?[0,1]:[1,0];
  winner=order.find(i=>canWin(s,i,30))??null;price=30;if(winner===null)throw Error("无可行分配");
 }}
 if(winner!==null){if(!canWin(s,winner,price))throw Error("阵容或资金不合法");s.draft[winner]-=price;s.signed.push({id:a.hero,owner:winner,price,build:initialBuild(a.hero),played:0,history:[{side:winner,price,at:now}]});s.log.push("俱乐部 "+(winner+1)+" 签约 #"+a.hero+" · "+price+"G");}
 else s.log.push("英雄 #"+a.hero+" 流拍，进入重拍池");
 s.auction=null;s.nominee=other(s.nominee);s.deadline=now+day;
 if(s.signed.length===s.size)s.phase="management";
}
export function advanceExpired(s:Recruit,now:number){
 let changed=false;
 if(s.phase==="draft"){
  if(s.auction&&s.auction.deadline<=now){finish(s,now);changed=true;}
  else if(!s.auction&&s.deadline<=now){skip(s,now);changed=true;}
 }
 for(const o of s.offers)if(o.state==="open"&&o.deadline<=now){o.state="expired";changed=true;}
 if(changed)s.version++;
 return changed;
}
function skip(s:Recruit,now:number){s.nominee=other(s.nominee);s.deadline=now+day;s.skips++;if(s.skips>=2)nominate(s,eligible(s)[0],now);}
export function train(s:Recruit,h:Signed,b:HeroBuild){
 if(!validBuild(h.id,b)||b.equipment!==undefined)throw Error("成长配置无效");
 const old=h.build;if(b.level<old.level)throw Error("不能降级");
 let fee=growthCosts[b.level-1]-growthCosts[old.level-1];
 if(attributes.some(k=>b.points[k]<old.points[k]||(b.wolf?.[k]??0)<(old.wolf?.[k]??0)))fee+=30;
 if(old.route!==null&&b.route!==old.route)fee+=50;
 if(s.cash[h.owner]<fee)throw Error("测试经营资金不足");
 s.cash[h.owner]=Math.round((s.cash[h.owner]-fee)*100)/100;h.build={...b,...(old.equipment?{equipment:old.equipment}:{})};s.log.push("培养 #"+h.id+" · "+fee+"G");
}
export function applyRecruit(original:Recruit,side:Side,b:any,now:number):Recruit{
 const s=structuredClone(original);if(s.phase==="draft"){
  if(b.action==="nominate"||b.action==="skip"){if(s.auction||side!==s.nominee)throw Error("尚未轮到提名");if(b.action==="skip")skip(s,now);else nominate(s,b.hero,now);}
  else if(b.action==="bid"||b.action==="pass"){
   const a=s.auction;if(!a||a.passed.includes(side)||a.leader===side||b.hero!==a.hero)throw Error("当前不能操作该拍卖");
   if(b.action==="bid"){if(typeof b.amount!=="number"||b.amount<(a.high?a.high+5:30)||!canWin(s,side,b.amount))throw Error("报价无效或无法预留最低阵容资金");a.high=b.amount;a.leader=side;a.deadline=now+day;if(a.passed.length)finish(s,now);}
   else{a.passed.push(side);if(a.leader!==null||a.passed.length===2)finish(s,now);else a.deadline=now+day;}
  }else throw Error("选秀尚未完成");
 }else{
  const h=s.signed.find(h=>h.id===b.hero&&h.owner===side);
  if(b.action==="train"){if(!h)throw Error("英雄不属于本俱乐部");if(s.offers.some(o=>o.hero===h.id&&o.state==="open"))throw Error("报价中的英雄已锁定");train(s,h,b.build);}
  else if(b.action==="equip"){if(!h||!validLoadout(h.id,b.loadout)||s.offers.some(o=>o.hero===h.id&&o.state==="open"))throw Error("配装不合法或英雄已锁定");h.build.equipment=b.loadout;}
  else if(b.action==="offer"){if(!h||h.played<3)throw Error("新签英雄须参加3场正式比赛后才可转会");if(counts(s)[side]-1<s.min||counts(s)[other(side)]+1>s.max)throw Error("交易后阵容人数不合法");if(!Number.isInteger(b.price)||b.price<=0||!Number.isInteger(b.hours)||b.hours<=0||b.hours>24*365||s.offers.filter(o=>o.seller===side&&o.state==="open").length>=3||s.offers.some(o=>o.hero===h.id&&o.state==="open"))throw Error("报价不合法");s.offers.push({id:b.offerId,hero:h.id,seller:side,price:b.price,deadline:now+b.hours*3600000,state:"open"});}
  else if(b.action==="cancel"||b.action==="accept"){
   const o=s.offers.find(o=>o.id===b.offerId&&o.state==="open");if(!o||o.deadline<=now)throw Error("报价已结束");
   if(b.action==="cancel"){if(o.seller!==side)throw Error("仅报价人可取消");o.state="cancelled";}
   else{const h=s.signed.find(h=>h.id===o.hero&&h.owner===o.seller);if(!h||h.played<3||o.seller===side||b.confirm!==true||s.cash[side]<o.price||counts(s)[o.seller]-1<s.min||counts(s)[side]+1>s.max)throw Error("成交条件不满足");s.cash[side]=Math.round((s.cash[side]-o.price)*100)/100;s.cash[o.seller]=Math.round((s.cash[o.seller]+o.price)*100)/100;h.owner=side;h.played=0;h.history.push({side,price:o.price,at:now});o.state="sold";s.log.push("转会 #"+h.id+" · "+o.price+"G");}
  }else throw Error("操作无效");
 }
 s.version++;return s;
}
