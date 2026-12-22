// V3.0.12: all money math uses integer hundredths of G, never floating wallet operations.
import {createHash} from "node:crypto";
import {templates} from "./equipment.js";
import {type Quality} from "./economyClient.js";
export * from "./economyClient.js";
export function orderPool(world:string,quality:Quality,cycle:number){
 return templates.filter(t=>t[2]===quality).map(t=>t[1]).sort((a,b)=>hash(world+":"+quality+":"+cycle+":"+a).localeCompare(hash(world+":"+quality+":"+cycle+":"+b)));
}
const hash=(s:string)=>createHash("sha256").update(s).digest("hex");
// A deterministic non-repeating queue; avoid repeats when a three-item period crosses a cycle.
export function rotation(world:string,period:number,quality:"精工"|"特性"){
 if(!Number.isSafeInteger(period)||period<1)throw Error("period");
 const offset=(period-1)*3,queue:string[]=[];
 for(let cycle=0;queue.length<offset+3;cycle++){
  const pool=orderPool(world,quality,cycle),remainder=queue.length%3;
  const carry=remainder?queue.slice(-remainder):[],first=remainder?pool.filter(x=>!carry.includes(x)).slice(0,3-remainder):[];
  queue.push(...first,...pool.filter(x=>!first.includes(x)));
 }
 return queue.slice(offset,offset+3);
}
export const auctionChoice=(world:string,period:number,exclude:string[])=>[...orderPool(world,"精工",period),...orderPool(world,"特性",period)].filter(v=>!exclude.includes(v)).sort((a,b)=>hash(world+period+a).localeCompare(hash(world+period+b)))[0];
export function bidAllowed(amount:number,base:number,current:number,available:number){
 return Number.isSafeInteger(amount)&&amount>0&&amount>= (current?current+100:base)&&amount<=available;
}
export const fingerprint=(body:Record<string,unknown>)=>hash(JSON.stringify(Object.keys(body).filter(k=>k!=="requestId").sort().map(k=>[k,body[k]])));

// Reuse a system-owned relic instance; never issue another while it exists or is being auctioned.
export function availableRelic(world:string,period:number,items:{name:string;id:string;state:string;auction_open:boolean}[]){
 for(const name of orderPool(world,"遗物",period)){const item=items.find(i=>i.name===name&&i.state!=="destroyed");if(!item)return {name,id:undefined};if(item.state==="system"&&!item.auction_open)return {name,id:item.id};}return null;
}
