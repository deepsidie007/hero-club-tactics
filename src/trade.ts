// Permanent, bilateral hero transactions. Existing V3.0.15 cash offers remain readable.
import type {Recruit,Side,Signed,Offer} from './recruitment.js';
const other=(s:Side):Side=>s===0?1:0;
export const offeredBy=(o:Offer):Side=>o.proposer??o.seller;
export const paidBy=(o:Offer):Side=>o.cashPayer??other(o.seller);
// Only the proposing club's own promised hero is locked; a proposal cannot lock a rival's roster.
export function lockedByOffer(s:Recruit,hero:number,except?:string){return s.offers.some(o=>o.state==='open'&&o.id!==except&&(offeredBy(o)===o.seller?o.hero===hero:o.requestedHero===hero));}
function hero(s:Recruit,id:number,owner:Side):Signed{const h=s.signed.find(h=>h.id===id&&h.owner===owner);if(!h||h.played<3)throw Error('双方涉及的英雄均须归属正确并完成3场正式比赛');return h;}
function validate(s:Recruit,o:Offer,accept:boolean){
 const a=hero(s,o.hero,o.seller),b=o.requestedHero===undefined?null:hero(s,o.requestedHero,other(o.seller));
 if(!b){const n=s.signed.filter(h=>h.owner===o.seller).length;if(n-1<s.min||s.signed.length-n+1>s.max)throw Error('交易后阵容人数不合法');}
 if(!Number.isSafeInteger(o.price)||o.price<0||o.price>100000000||(!b&&(o.price===0||paidBy(o)===o.seller)))throw Error('经营金币报价无效');
 if(o.cashPayer!==undefined&&o.cashPayer!==0&&o.cashPayer!==1)throw Error('支付方向无效');
 if(accept){if(lockedByOffer(s,a.id,o.id)||b&&lockedByOffer(s,b.id,o.id))throw Error('涉及英雄存在其他有效报价，请先撤回');}
 else{const own=offeredBy(o)===o.seller?a:b;if(own&&lockedByOffer(s,own.id,o.id))throw Error('该英雄已有有效报价');}
 if((accept||paidBy(o)===offeredBy(o))&&s.cash[paidBy(o)]<o.price)throw Error('经营资金不足');
 return [a,b] as const;
}
function make(s:Recruit,side:Side,b:any,now:number,prior?:Offer){
 const id=prior?b.newOfferId:b.offerId;
 if(typeof id!=='string'||!id||s.offers.some(o=>o.id===id)||!Number.isSafeInteger(b.hours)||b.hours<=0||b.hours>24*365)throw Error('报价编号或有效期无效');
 if(s.offers.filter(o=>offeredBy(o)===side&&o.state==='open'&&o.id!==prior?.id).length>=3)throw Error('最多同时发出3个有效报价');
 const seller=prior?.seller??side,requestedHero=prior?prior.requestedHero:b.requestedHero;
 const o:Offer={id,hero:prior?.hero??b.hero,seller,price:b.price,deadline:now+b.hours*3600000,state:'open',proposer:side,cashPayer:b.cashPayer??other(seller),createdAt:now,...(requestedHero===undefined?{}:{requestedHero}),...(prior?{parentId:prior.id}:{})};
 // Old proposal is excluded only during the atomic replacement, not afterwards.
 if(prior){prior.state='countered';prior.closedAt=now;}
 validate(s,o,false);s.offers.push(o);s.log.push((prior?'反报价':'转会报价')+' #'+o.hero+(o.requestedHero===undefined?'':' ↔ #'+o.requestedHero)+' · '+o.price+'G');
}
export function applyTrade(s:Recruit,side:Side,b:any,now:number){
 if(b.action==='offer'){make(s,side,b,now);return;}
 const o=s.offers.find(o=>o.id===b.offerId&&o.state==='open');if(!o||o.deadline<=now)throw Error('报价已结束');
 const proposer=offeredBy(o);
 if(b.action==='cancel'){if(side!==proposer)throw Error('仅报价人可撤回');o.state='cancelled';o.closedAt=now;return;}
 if(side===proposer)throw Error('仅对方可回应报价');
 if(b.action==='reject'){o.state='rejected';o.closedAt=now;return;}
 if(b.action==='counter'){make(s,side,b,now,o);return;}
 if(b.action!=='accept'||b.confirm!==true)throw Error('需要明确确认成交');
 const [a,partner]=validate(s,o,true),payer=paidBy(o),receiver=other(payer);
 s.cash[payer]=Math.round((s.cash[payer]-o.price)*100)/100;s.cash[receiver]=Math.round((s.cash[receiver]+o.price)*100)/100;
 const move=(h:Signed,to:Side,exchange?:number)=>{h.owner=to;h.played=0;h.history.push({side:to,price:exchange===undefined?o.price:0,at:now,tradeId:o.id,...(exchange===undefined?{}:{exchangeHero:exchange,cash:o.price,cashPayer:payer})});};
 move(a,other(o.seller),partner?.id);if(partner)move(partner,o.seller,a.id);
 o.state='sold';o.closedAt=now;
 // Other unaccepted proposals referring to either moved hero can no longer settle.
 for(const p of s.offers)if(p.state==='open'&&[p.hero,p.requestedHero].some(id=>id===a.id||partner&&id===partner.id)){p.state='cancelled';p.closedAt=now;}
 s.log.push('转会 #'+a.id+(partner?' ↔ #'+partner.id:'')+' · '+o.price+'G');
}
