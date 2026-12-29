// An uncertain permanent-economy mutation retains its original operation ID until the server confirms or rejects it.
import {definitiveRejection} from "./battleSync356.js";
export type EconomyPending369={body:Record<string,unknown>&{requestId:string;action:string};label:string};
export function readEconomyPending369(raw:string|null):EconomyPending369|null{
 try{const p=JSON.parse(raw??"null");return p&&typeof p.label==="string"&&p.body&&typeof p.body.action==="string"&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(p.body.requestId)?p:null}catch{return null}
}
export function newEconomyPending369(body:object,label:string,requestId:string):EconomyPending369{
 return {body:{...structuredClone(body),requestId} as EconomyPending369["body"],label};
}
export function economyConfirmed369(value:any){
 return !!value&&Number.isSafeInteger(value.balance)&&value.balance>=0&&Array.isArray(value.items)&&Array.isArray(value.ledger)&&typeof value.club==="string";
}
export async function reconcileEconomy369(api:(path:string,body:object)=>Promise<any>,path:string,p:EconomyPending369){
 try{const data=await api(path,p.body);if(!economyConfirmed369(data))throw Error("经营响应不完整");return {status:"confirmed" as const,data}}
 catch(e){return {status:definitiveRejection(e)?"rejected" as const:"uncertain" as const,error:e instanceof Error?e.message:"操作结果待确认"}}
}
