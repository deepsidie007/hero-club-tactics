import {trainingQuote,noBenefits,type FacilityBenefits} from "./facilityBenefits354.js";
import {experienceOf,requireExperience,xpTotal,type HeroExperience} from "./experience352.js";
import {applyTrade,lockedByOffer} from "./trade.js";
import {blankPoints,validBuild,trainingCost,type HeroBuild} from "./growth.js";
import {validLoadout} from "./equipment.js";
export type Side=0|1;
export type Signed={id:number;owner:Side;price:number;build:HeroBuild;played:number;experience?:HeroExperience;history:{side:Side;price:number;at:number;tradeId?:string;exchangeHero?:number;cash?:number;cashPayer?:Side}[]};
export type Auction={hero:number;leader:Side|null;high:number;passed:Side[];deadline:number};
export type Offer={id:string;hero:number;seller:Side;price:number;deadline:number;state:"open"|"sold"|"cancelled"|"expired"|"countered"|"rejected";requestedHero?:number;proposer?:Side;cashPayer?:Side;createdAt?:number;closedAt?:number;parentId?:string};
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
 for(const o of s.offers)if(o.state==="open"&&o.deadline<=now){o.state="expired";o.closedAt=now;changed=true;}
 if(changed)s.version++;
 return changed;
}
function skip(s:Recruit,now:number){s.nominee=other(s.nominee);s.deadline=now+day;s.skips++;if(s.skips>=2)nominate(s,eligible(s)[0],now);}
export function train(s:Recruit,h:Signed,b:HeroBuild,formalXP=false,now=Date.now(),benefits:FacilityBenefits=noBenefits){
 if(!validBuild(h.id,b)||b.equipment!==undefined)throw Error("成长配置无效");
 const old=h.build;if(b.level<old.level)throw Error("不能降级");
 const cost=trainingQuote(old,b,formalXP?benefits:noBenefits),fee=cost.total;
 if(formalXP)requireExperience(h,b.level);
 if(s.cash[h.owner]<fee)throw Error("经营资金不足");
 if(formalXP){const e=experienceOf(h);h.experience=e;if(b.level>old.level)e.upgrades.push({from:old.level,to:b.level,at:now,club:h.owner,cost:fee,upgradeCost:cost.upgrade,xp:xpTotal(h)});}
 s.cash[h.owner]=Math.round((s.cash[h.owner]-fee)*100)/100;h.build={...b,...(old.equipment?{equipment:old.equipment}:{})};s.log.push("培养 #"+h.id+" · "+fee+"G"+(cost.saved?"（建筑减免 "+cost.saved+"G）":""));
}
export function applyRecruit(original:Recruit,side:Side,b:any,now:number,formalXP=false,benefits:FacilityBenefits=noBenefits):Recruit{
 const s=structuredClone(original);if(s.phase==="draft"){
  if(b.action==="nominate"||b.action==="skip"){if(s.auction||side!==s.nominee)throw Error("尚未轮到提名");if(b.action==="skip")skip(s,now);else nominate(s,b.hero,now);}
  else if(b.action==="bid"||b.action==="pass"){
   const a=s.auction;if(!a||a.passed.includes(side)||a.leader===side||b.hero!==a.hero)throw Error("当前不能操作该拍卖");
   if(b.action==="bid"){if(typeof b.amount!=="number"||b.amount<(a.high?a.high+5:30)||!canWin(s,side,b.amount))throw Error("报价无效或无法预留最低阵容资金");a.high=b.amount;a.leader=side;a.deadline=now+day;if(a.passed.length)finish(s,now);}
   else{a.passed.push(side);if(a.leader!==null||a.passed.length===2)finish(s,now);else a.deadline=now+day;}
  }else throw Error("选秀尚未完成");
 }else{
  const h=s.signed.find(h=>h.id===b.hero&&h.owner===side);
  if(b.action==="train"){if(!h)throw Error("英雄不属于本俱乐部");if(lockedByOffer(s,h.id))throw Error("报价中的英雄已锁定");train(s,h,b.build,formalXP,now,benefits);}
  else if(b.action==="equip"){if(!h||!validLoadout(h.id,b.loadout)||lockedByOffer(s,h.id))throw Error("配装不合法或英雄已锁定");h.build.equipment=b.loadout;}
  else if(["offer","cancel","accept","reject","counter"].includes(b.action))applyTrade(s,side,b,now);
  else throw Error("操作无效");
 }
 if(formalXP)for(const h of s.signed)h.experience??=experienceOf(h);
 s.version++;return s;
}
