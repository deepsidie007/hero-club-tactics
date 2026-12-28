import React,{useState} from 'react';
import {roster} from './hex';
import {heroImage} from './BattleEffects';
import {lockedByOffer,offeredBy,paidBy} from './trade';
import type {Offer,Recruit,Side} from './recruitment';
const heroName=(id:number)=>roster[id]?.name??'英雄 '+id;
const labels:Record<Offer['state'],string>={open:'待回复',sold:'已成交',cancelled:'已撤回 / 失效',expired:'已过期',countered:'已反报价',rejected:'已拒绝'};
export default function TransferPanel({data,act,busy}:{data:any;act:(b:object,version?:number)=>Promise<boolean|undefined>;busy:boolean}){
 const s:Recruit=data.state,side:Side=data.side,locked=busy||data.locked;
 const [form,F]=useState<{hero:number;partner:string;price:string;payer:Side;hours:string;counter?:Offer;version:number}|null>(null),[confirm,C]=useState<Offer|null>(null),[showAll,A]=useState(false);
 const club=(i:number)=>data.clubs[i]?.name??'俱乐部 '+(i+1);
 const mine=s.signed.filter(h=>h.owner===side),others=s.signed.filter(h=>h.owner!==side),eligible=mine.filter(h=>h.played>=3&&!lockedByOffer(s,h.id)&&!data.bundleLocks?.includes(h.id));
 const describe=(o:Offer)=>`${club(o.seller)} 转出 ${heroName(o.hero)}${o.requestedHero===undefined?'':`，换入 ${heroName(o.requestedHero)}`}；${o.price?club(paidBy(o))+' 支付 '+o.price+' G':'无金币补差'}`;
 const begin=(hero:number)=>F({hero,partner:'',price:'',payer:(1-side) as Side,hours:'24',version:s.version});
 const counter=(o:Offer)=>F({hero:o.hero,partner:o.requestedHero===undefined?'':String(o.requestedHero),price:String(o.price),payer:paidBy(o),hours:'24',counter:o,version:s.version});
 const change=(patch:Partial<NonNullable<typeof form>>)=>F(f=>f?{...f,...patch}:f);
 const sellOK=mine.length>s.min&&others.length<s.max;
 const valid=form&&form.price!==''&&Number.isSafeInteger(Number(form.price))&&Number(form.price)>=0&&(form.partner!==''||Number(form.price)>0&&(form.counter?true:sellOK))&&Number.isSafeInteger(Number(form.hours))&&Number(form.hours)>0&&Number(form.hours)<=8760;
 async function submit(){if(!form||!valid)return;const b={action:form.counter?'counter':'offer',...(form.counter?{offerId:form.counter.id}:{hero:form.hero,...(form.partner!==''?{requestedHero:Number(form.partner)}:{})}),price:Number(form.price),cashPayer:form.partner===''?(1-(form.counter?.seller??side)) as Side:form.payer,hours:Number(form.hours)};if(await act(b,form.version))F(null);}
 return <article className="transfer-panel" id="club-transfer"><header className="recruit-header"><div><h2>英雄转会市场</h2><p>永久转会 · 英雄互换 · 经营金币补差</p></div><button disabled={locked||!eligible.length} onClick={()=>begin(eligible[0].id)}>新建报价</button></header>
 <p>本队 {mine.length}/{s.max} 名；对方 {others.length}/{s.max} 名。双方涉及英雄均须在当前俱乐部出场满3场，换队后重新计算保护期。</p>
 {data.locked&&<p role="status">赛事进行中，交易与培养已锁定。</p>}
 {!eligible.length&&<p>暂时没有满足保护期且未锁定的己方英雄。</p>}
 <div className="transfer-list">{s.offers.filter(o=>o.state==='open'||showAll).slice().reverse().map(o=><section className="transfer-offer" key={o.id}><div className="transfer-heroes"><img src={heroImage(o.hero)} alt=""/><div><b>{heroName(o.hero)} {o.requestedHero!==undefined?' ↔ '+heroName(o.requestedHero):''}</b><p>{describe(o)}</p><small>{club(offeredBy(o))} 报价 · {labels[o.state]} · 截止 {new Date(o.deadline).toLocaleString('zh-CN')}</small></div>{o.requestedHero!==undefined&&<img src={heroImage(o.requestedHero)} alt=""/>}</div>{o.state==='open'&&<div className="econ-actions">{offeredBy(o)===side?<button disabled={locked} onClick={()=>act({action:'cancel',offerId:o.id})}>撤回报价</button>:<><button disabled={locked} onClick={()=>C(o)}>接受报价</button><button disabled={locked} onClick={()=>counter(o)}>反报价</button><button disabled={locked} onClick={()=>act({action:'reject',offerId:o.id})}>拒绝</button></>}</div>}</section>)}</div>
 {!s.offers.some(o=>o.state==='open')&&!showAll&&<p>暂无待处理报价。</p>}<button onClick={()=>A(v=>!v)}>{showAll?'仅待处理报价':'查看全部谈判记录'}</button>
 {form&&<div className="growth-backdrop"><section className="growth-modal transfer-modal" role="dialog" aria-modal="true"><header><h2>{form.counter?'反报价':'新建转会报价'}</h2><button onClick={()=>F(null)}>关闭</button></header>{form.counter?<p>{heroName(form.hero)}{form.partner!==''?' ↔ '+heroName(Number(form.partner)):''} · 仅修改金币和有效期，双方需重新确认。</p>:<><label>转出英雄<select value={form.hero} onChange={e=>change({hero:Number(e.target.value)})}>{eligible.map(h=><option key={h.id} value={h.id}>{heroName(h.id)} · Lv.{h.build.level}</option>)}</select></label><label>换入英雄<select value={form.partner} onChange={e=>change({partner:e.target.value,price:e.target.value===''?'':'0'})}><option value="">不换入（现金转会）</option>{others.filter(h=>h.played>=3).map(h=><option key={h.id} value={h.id}>{heroName(h.id)} · Lv.{(h as any).level??h.build?.level}</option>)}</select></label>{form.partner===''&&!sellOK&&<p>当前阵容人数不允许单向转会，请选择互换。</p>}</>}
 {form.partner!==''&&<label>补差支付方<select value={form.payer} onChange={e=>change({payer:Number(e.target.value) as Side})}>{[0,1].map(i=><option key={i} value={i}>{club(i)}</option>)}</select></label>}
 <label>{form.partner===''?'转会费用':'金币补差（0 为等价互换）'}<input type="number" min={form.partner===''?1:0} step="1" value={form.price} onChange={e=>change({price:e.target.value})}/></label><label>报价有效小时<input type="number" min="1" max="8760" value={form.hours} onChange={e=>change({hours:e.target.value})}/></label><p>绑定装备、等级、天赋及历史随英雄永久转移。报价不自动扣款；成交时重新验证资金及归属。</p><button disabled={locked||!valid} onClick={submit}>确认发送</button></section></div>}
 {confirm&&<div className="growth-backdrop"><section className="growth-modal transfer-modal" role="dialog" aria-modal="true"><h2>确认永久交易</h2><p>{describe(confirm)}</p><p>成交后不可撤销。涉及英雄及已穿戴装备将同时转移。</p><button disabled={locked} onClick={async()=>{if(await act({action:'accept',offerId:confirm.id,confirm:true}))C(null)}}>确认成交</button><button onClick={()=>C(null)}>返回</button></section></div>}
 </article>;
}
