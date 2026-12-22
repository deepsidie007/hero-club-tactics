// JSON-safe status data, independent of rendering and storage.
export type Slow={source:string;amount:number;turns:number};
export type Ward={source:string;amount:number;turns:number;start?:boolean;magicOnly?:boolean};
export type Zone={owner:number;side:number;kind:"gravity"|"ice"|"wood"|"ball"|"fire";pos:number;radius:number;turns:number;value:number;granted:number[];cells?:number[];collapse?:boolean;hits?:Record<number,number>;lastRound?:Record<number,number>;slow?:boolean};
export const statuses310=()=>({bleed:0,hotAmount:5,stun:0,root:0,extraMoveAP:0,movedCount:0,movePenalty:0,slows:[] as Slow[],wards:[] as Ward[],wolfFragile:false,guardedWolf:false,rootShares:0,hunt:false,burn:0,burnDamage:0,magicBreak:0,wound:0,woundTurns:0});
export type Status310=ReturnType<typeof statuses310>;
export function migrate310<T extends Partial<Status310>>(u:T){const d=statuses310();for(const k of Object.keys(d) as (keyof Status310)[])if(u[k]===undefined)Object.assign(u,{[k]:d[k]});}
export function totalShield(u:{shield?:number;wards?:Ward[]}){return (u.shield??0)+(u.wards??[]).reduce((v,w)=>v+w.amount,0)}
export function ward(u:{wards:Ward[]},source:string,amount:number,turns:number,start=false,magicOnly=false){
 const old=u.wards.find(w=>w.source===source);if(old){old.amount=Math.max(old.amount,amount);old.turns=turns;old.start=start;old.magicOnly=magicOnly;}
 else if(amount>0)u.wards.push({source,amount,turns,start,magicOnly});
}
export function absorb(u:{shield:number;shieldTurns:number;wards:Ward[]},d:number,magic=false){
 const entries=[...u.wards.filter(w=>!w.magicOnly||magic).map(w=>({w,turns:w.turns,start:w.start})),{w:null,turns:u.shieldTurns,start:false}].sort((a,b)=>a.turns-b.turns||Number(b.start)-Number(a.start));
 for(const e of entries){const amount=e.w?e.w.amount:u.shield;const take=Math.min(d,amount);if(e.w)e.w.amount-=take;else u.shield-=take;d-=take;}
 u.wards=u.wards.filter(w=>w.amount>0);return d;
}
export function slow(u:{slows:Slow[]},source:string,amount:number,turns:number){const old=u.slows.find(x=>x.source===source);if(old){old.amount=amount;old.turns=turns}else u.slows.push({source,amount,turns});}
export const strongestSlow=(u:{slows:Slow[]})=>Math.max(0,...(u.slows??[]).map(x=>x.amount));
